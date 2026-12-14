import crypto from 'node:crypto';
import {
  ALL_BODIES,
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  addDaysToCivilDate,
  computeDailySkyEphemeris,
  computeYearSweepVocWindows,
  formatIsoDate,
  isLeapYear,
  type CivilDate,
  type DailySkyEphemeris
} from '@western-astro/core';
import {
  bootstrapSchema,
  createEtlJobRun,
  finishEtlJobRun,
  getCompletedCheckpointYears,
  getDailySkyByDate,
  seedReferenceTables,
  upsertCheckpoint,
  upsertDailySkyRows,
  type DbConnection,
  type EtlJobType,
  type WesternAstroDb
} from '@western-astro/db';
import { acquireEtlAdvisoryLock, DEFAULT_ETL_LOCK_KEY } from './lock.js';

export interface BackfillOptions {
  readonly fromYear?: number | undefined;
  readonly toYear?: number | undefined;
  readonly resume?: boolean | undefined;
  readonly force?: boolean | undefined;
  readonly jobType?: EtlJobType | undefined;
  readonly lockKey?: string | undefined;
  readonly lockRegistry?: Set<string> | undefined;
  readonly retryDelaysMs?: readonly number[] | undefined;
  readonly skipVerify?: boolean | undefined;
  readonly onBeforeYearLoad?: ((year: number) => Promise<void> | void) | undefined;
}

export interface BackfillResult {
  readonly runId: string;
  readonly status: 'SUCCEEDED' | 'FAILED' | 'SKIPPED_LOCKED';
  readonly fromYear: number;
  readonly toYear: number;
  readonly totalDaysExpected: number;
  readonly rowsUpserted: number;
  readonly processedYears: readonly number[];
  readonly skippedYears: readonly number[];
  readonly verification?: DataQualityReport | undefined;
  readonly errorMessage?: string | undefined;
}

export interface DataQualityReport {
  readonly passed: boolean;
  readonly fromDate: string;
  readonly toDate: string;
  readonly expectedCount: number;
  readonly actualCount: number;
  readonly missingDatesSample: readonly string[];
  readonly invalidFormatCount: number;
  readonly staleVersionCount: number;
  readonly spotCheckErrors: readonly string[];
}

function countDaysInRange(fromYear: number, toYear: number): number {
  let total = 0;
  for (let y = fromYear; y <= toYear; y += 1) {
    total += isLeapYear(y) ? 366 : 365;
  }
  return total;
}

function extractYearBatch(year: number): DailySkyEphemeris[] {
  const vocByDate = computeYearSweepVocWindows(year, DEFAULT_OBSERVER.tzOffsetMin);
  const rows: DailySkyEphemeris[] = [];
  let cursor: CivilDate = { year, month: 1, day: 1 };
  while (cursor.year === year) {
    const iso = formatIsoDate(cursor);
    const vocWindows = vocByDate[iso] ?? [];
    rows.push(computeDailySkyEphemeris(cursor, DEFAULT_OBSERVER, vocWindows));
    cursor = addDaysToCivilDate(cursor, 1);
  }
  return rows;
}

function validateAndChecksumYearBatch(year: number, rows: readonly DailySkyEphemeris[]): string {
  const expected = isLeapYear(year) ? 366 : 365;
  if (rows.length !== expected) {
    throw new Error(`Year ${year} expected ${expected} days but extracted ${rows.length}`);
  }

  const digestParts: unknown[] = [];

  for (const row of rows) {
    for (const body of ALL_BODIES) {
      const p = row.planets[body];
      if (!p) {
        throw new Error(`Missing planet ${body} on ${row.gregorianDate}`);
      }
      if (!(p.elonDeg >= 0 && p.elonDeg < 360)) {
        throw new Error(`Invalid longitude ${p.elonDeg} for ${body} on ${row.gregorianDate}`);
      }
      if (!(p.distanceAu > 0)) {
        throw new Error(`Invalid distanceAu ${p.distanceAu} for ${body} on ${row.gregorianDate}`);
      }
      if (!Number.isFinite(p.dailySpeedDeg)) {
        throw new Error(`Non-finite dailySpeedDeg for ${body} on ${row.gregorianDate}`);
      }
    }

    if (row.planetaryHours.length !== 24) {
      throw new Error(
        `Expected 24 planetary hours on ${row.gregorianDate}, got ${row.planetaryHours.length}`
      );
    }
    if (row.planetaryHours[0]?.ruler !== row.planetaryDayRuler) {
      throw new Error(
        `First planetary hour ruler mismatch on ${row.gregorianDate}: ${row.planetaryHours[0]?.ruler} vs ${row.planetaryDayRuler}`
      );
    }
    if (row.sunsetLocal <= row.sunriseLocal) {
      throw new Error(
        `Invalid sunrise/sunset order on ${row.gregorianDate}: ${row.sunriseLocal} >= ${row.sunsetLocal}`
      );
    }

    digestParts.push({
      d: row.gregorianDate,
      jdn: row.jdn,
      r: row.planetaryDayRuler,
      u: row.universalDayNumber,
      mp: row.moonPhaseName,
      sun: row.planets.Sun.elonDeg,
      moon: row.planets.Moon.elonDeg
    });
  }

  return crypto.createHash('sha256').update(JSON.stringify(digestParts)).digest('hex');
}

async function sleepMs(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function verifyDataQualityGates(
  conn: DbConnection,
  options: { readonly fromYear?: number | undefined; readonly toYear?: number | undefined } = {}
): Promise<DataQualityReport> {
  const fromYear = options.fromYear ?? 1900;
  const toYear = options.toYear ?? 2100;
  const fromDate = `${String(fromYear).padStart(4, '0')}-01-01`;
  const toDate = `${String(toYear).padStart(4, '0')}-12-31`;
  const expectedCount = countDaysInRange(fromYear, toYear);

  const countRows = await conn.queryRaw<{ cnt: number | string }>(
    `SELECT COUNT(*)::int AS cnt
     FROM daily_sky_ephemeris
     WHERE gregorian_date BETWEEN $1::date AND $2::date;`,
    [fromDate, toDate]
  );
  const actualCount = Number(countRows[0]?.cnt ?? 0);

  const missingRows = await conn.queryRaw<{ missing_date: string | Date }>(
    `SELECT to_char(gs::date, 'YYYY-MM-DD') AS missing_date
     FROM generate_series($1::date, $2::date, '1 day'::interval) AS gs
     EXCEPT
     SELECT to_char(gregorian_date, 'YYYY-MM-DD') AS missing_date
     FROM daily_sky_ephemeris
     WHERE gregorian_date BETWEEN $1::date AND $2::date
     ORDER BY missing_date
     LIMIT 10;`,
    [fromDate, toDate]
  );
  const missingDatesSample = missingRows.map((r) => String(r.missing_date));

  const invalidRows = await conn.queryRaw<{ invalid_rows: number | string }>(
    `SELECT COUNT(*)::int AS invalid_rows
     FROM daily_sky_ephemeris
     WHERE gregorian_date BETWEEN $1::date AND $2::date
       AND (
         jsonb_array_length(planetary_hours_json) <> 24
         OR NOT (
           planets_json ? 'Sun' AND planets_json ? 'Moon' AND planets_json ? 'Mercury'
           AND planets_json ? 'Venus' AND planets_json ? 'Mars' AND planets_json ? 'Jupiter'
           AND planets_json ? 'Saturn' AND planets_json ? 'Uranus' AND planets_json ? 'Neptune'
           AND planets_json ? 'Pluto'
         )
       );`,
    [fromDate, toDate]
  );
  const invalidFormatCount = Number(invalidRows[0]?.invalid_rows ?? 0);

  const staleRows = await conn.queryRaw<{ stale_count: number | string }>(
    `SELECT COUNT(*)::int AS stale_count
     FROM daily_sky_ephemeris
     WHERE gregorian_date BETWEEN $1::date AND $2::date
       AND engine_version <> $3;`,
    [fromDate, toDate, ENGINE_VERSION]
  );
  const staleVersionCount = Number(staleRows[0]?.stale_count ?? 0);

  const spotCheckErrors: string[] = [];
  if (fromYear <= 2026 && toYear >= 2026) {
    const d1 = await getDailySkyByDate(conn.db, '2026-03-05');
    if (!d1) {
      spotCheckErrors.push('Missing spot-check date 2026-03-05');
    } else {
      if (d1.planetaryDayRuler !== 'Jupiter') {
        spotCheckErrors.push(`2026-03-05 planetaryDayRuler=${d1.planetaryDayRuler}, expected Jupiter`);
      }
      if (d1.sunriseLocal !== '06:14:02') {
        spotCheckErrors.push(`2026-03-05 sunriseLocal=${d1.sunriseLocal}, expected 06:14:02`);
      }
      if (!d1.retrogradePlanets.includes('Mercury')) {
        spotCheckErrors.push('2026-03-05 expected Mercury in retrogradePlanets');
      }
    }

    const d2 = await getDailySkyByDate(conn.db, '2026-03-06');
    if (!d2) {
      spotCheckErrors.push('Missing spot-check date 2026-03-06');
    } else if (!d2.isMoonVocAtNoon) {
      spotCheckErrors.push('2026-03-06 expected isMoonVocAtNoon=true');
    }

    const d3 = await getDailySkyByDate(conn.db, '2026-12-14');
    if (!d3) {
      spotCheckErrors.push('Missing spot-check date 2026-12-14');
    } else if (d3.planetaryDayRuler !== 'Moon') {
      spotCheckErrors.push(`2026-12-14 planetaryDayRuler=${d3.planetaryDayRuler}, expected Moon`);
    }
  }

  const passed =
    actualCount === expectedCount &&
    missingDatesSample.length === 0 &&
    invalidFormatCount === 0 &&
    staleVersionCount === 0 &&
    spotCheckErrors.length === 0;

  return {
    passed,
    fromDate,
    toDate,
    expectedCount,
    actualCount,
    missingDatesSample,
    invalidFormatCount,
    staleVersionCount,
    spotCheckErrors
  };
}

export async function runBackfill(
  conn: DbConnection,
  options: BackfillOptions = {}
): Promise<BackfillResult> {
  const fromYear = options.fromYear ?? 1900;
  const toYear = options.toYear ?? 2100;
  if (fromYear < 1900 || toYear > 2100 || fromYear > toYear) {
    throw new Error(`Invalid year range: ${fromYear}..${toYear}`);
  }

  const jobType: EtlJobType = options.jobType ?? 'FULL_BACKFILL';
  const resume = Boolean(options.resume);
  const force = Boolean(options.force);
  const lockKey = options.lockKey ?? DEFAULT_ETL_LOCK_KEY;
  const retryDelaysMs = options.retryDelaysMs ?? [1000, 2000, 4000];
  const fromDate = `${String(fromYear).padStart(4, '0')}-01-01`;
  const toDate = `${String(toYear).padStart(4, '0')}-12-31`;
  const totalDaysExpected = countDaysInRange(fromYear, toYear);

  await bootstrapSchema(conn.db);
  await seedReferenceTables(conn.db);

  const lock = await acquireEtlAdvisoryLock(conn, lockKey, options.lockRegistry);
  if (!lock.acquired) {
    console.log(
      JSON.stringify({
        event: 'WESTERN_ETL_SKIPPED_LOCKED',
        jobType,
        lockKey,
        fromYear,
        toYear
      })
    );
    const runId = await createEtlJobRun(conn.db, {
      jobType,
      status: 'SKIPPED_LOCKED',
      engineVersion: ENGINE_VERSION,
      dateFrom: fromDate,
      dateTo: toDate,
      totalDaysExpected
    });
    await finishEtlJobRun(conn.db, runId, 'SKIPPED_LOCKED', 0, 0, 'Advisory lock held by another worker');
    return {
      runId,
      status: 'SKIPPED_LOCKED',
      fromYear,
      toYear,
      totalDaysExpected,
      rowsUpserted: 0,
      processedYears: [],
      skippedYears: []
    };
  }

  const startedMs = Date.now();
  const runId = await createEtlJobRun(conn.db, {
    jobType,
    status: 'RUNNING',
    engineVersion: ENGINE_VERSION,
    dateFrom: fromDate,
    dateTo: toDate,
    totalDaysExpected
  });

  let rowsUpserted = 0;
  const processedYears: number[] = [];
  const skippedYears: number[] = [];

  try {
    const completedYears =
      resume && !force
        ? await getCompletedCheckpointYears(conn.db, jobType, ENGINE_VERSION)
        : new Set<number>();

    for (let year = fromYear; year <= toYear; year += 1) {
      if (resume && !force && completedYears.has(year)) {
        skippedYears.push(year);
        continue;
      }

      // Phase 1: Extract (Year-Sweep VoC Moon + daily ephemeris)
      const batch = extractYearBatch(year);

      // Phase 2: Transform & Validate
      const checksumSha256 = validateAndChecksumYearBatch(year, batch);

      // Phase 3: Load (Single Transaction / Year with exponential retry)
      let loaded = false;
      let lastError: unknown;
      for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
        try {
          if (options.onBeforeYearLoad) {
            await options.onBeforeYearLoad(year);
          }

          await conn.db.transaction(async (tx) => {
            const txDb = tx as unknown as WesternAstroDb;
            await upsertDailySkyRows(txDb, batch);
            await upsertCheckpoint(txDb, {
              jobType,
              targetYear: year,
              engineVersion: ENGINE_VERSION,
              status: 'COMPLETED',
              rowsProcessed: batch.length,
              checksumSha256,
              lastRunId: runId
            });
          });

          loaded = true;
          break;
        } catch (err) {
          lastError = err;
          const delay = retryDelaysMs[attempt];
          if (delay !== undefined) {
            await sleepMs(delay);
          }
        }
      }

      if (!loaded) {
        const message =
          lastError instanceof Error ? lastError.message : String(lastError ?? 'Unknown load error');
        await upsertCheckpoint(conn.db, {
          jobType,
          targetYear: year,
          engineVersion: ENGINE_VERSION,
          status: 'FAILED',
          rowsProcessed: 0,
          checksumSha256,
          lastRunId: runId
        });
        await finishEtlJobRun(
          conn.db,
          runId,
          'FAILED',
          rowsUpserted,
          Date.now() - startedMs,
          `Year ${year} failed: ${message}`
        );
        return {
          runId,
          status: 'FAILED',
          fromYear,
          toYear,
          totalDaysExpected,
          rowsUpserted,
          processedYears,
          skippedYears,
          errorMessage: `Year ${year} failed: ${message}`
        };
      }

      rowsUpserted += batch.length;
      processedYears.push(year);
    }

    // Phase 4: Verify
    let verification: DataQualityReport | undefined;
    if (!options.skipVerify) {
      verification = await verifyDataQualityGates(conn, { fromYear, toYear });
      if (!verification.passed) {
        const msg = `Data quality verification failed: missing=${verification.missingDatesSample.join(',')}, invalid=${verification.invalidFormatCount}, stale=${verification.staleVersionCount}, spot=${verification.spotCheckErrors.join(';')}`;
        await finishEtlJobRun(conn.db, runId, 'FAILED', rowsUpserted, Date.now() - startedMs, msg);
        return {
          runId,
          status: 'FAILED',
          fromYear,
          toYear,
          totalDaysExpected,
          rowsUpserted,
          processedYears,
          skippedYears,
          verification,
          errorMessage: msg
        };
      }
    }

    await finishEtlJobRun(conn.db, runId, 'SUCCEEDED', rowsUpserted, Date.now() - startedMs, null);
    return {
      runId,
      status: 'SUCCEEDED',
      fromYear,
      toYear,
      totalDaysExpected,
      rowsUpserted,
      processedYears,
      skippedYears,
      verification
    };
  } finally {
    await lock.release();
  }
}
