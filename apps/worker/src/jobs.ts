import {
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  computeDailySkyEphemeris,
  computeYearSweepVocWindows,
  parseIsoDate,
  type DailySkyEphemeris,
  type MoonVocWindow
} from '@western-astro/core';
import {
  bootstrapSchema,
  cleanupExpiredCacheAndAuditLogs,
  createEtlJobRun,
  deleteCheckpointsForJobAndVersion,
  finishEtlJobRun,
  seedReferenceTables,
  upsertDailySkyRows,
  type CacheCleanupResult,
  type DbConnection
} from '@western-astro/db';
import { runBackfill, type BackfillResult } from './etl-pipeline.js';
import { acquireEtlAdvisoryLock, DEFAULT_ETL_LOCK_KEY } from './lock.js';

export interface IntegritySyncOptions {
  readonly fromYear?: number | undefined;
  readonly toYear?: number | undefined;
  readonly lockKey?: string | undefined;
  readonly lockRegistry?: Set<string> | undefined;
}

export interface IntegritySyncResult {
  readonly runId: string;
  readonly status: 'SUCCEEDED' | 'FAILED' | 'SKIPPED_LOCKED';
  readonly missingOrStaleCount: number;
  readonly rowsUpserted: number;
  readonly errorMessage?: string | undefined;
}

export async function runIntegritySync(
  conn: DbConnection,
  options: IntegritySyncOptions = {}
): Promise<IntegritySyncResult> {
  const fromYear = options.fromYear ?? 1900;
  const toYear = options.toYear ?? 2100;
  const fromDate = `${String(fromYear).padStart(4, '0')}-01-01`;
  const toDate = `${String(toYear).padStart(4, '0')}-12-31`;
  const lockKey = options.lockKey ?? DEFAULT_ETL_LOCK_KEY;

  await bootstrapSchema(conn.db);
  await seedReferenceTables(conn.db);

  const lock = await acquireEtlAdvisoryLock(conn, lockKey, options.lockRegistry);
  if (!lock.acquired) {
    console.log(
      JSON.stringify({
        event: 'WESTERN_ETL_SKIPPED_LOCKED',
        jobType: 'INTEGRITY_SYNC',
        lockKey
      })
    );
    const runId = await createEtlJobRun(conn.db, {
      jobType: 'INTEGRITY_SYNC',
      status: 'SKIPPED_LOCKED',
      engineVersion: ENGINE_VERSION,
      dateFrom: fromDate,
      dateTo: toDate
    });
    await finishEtlJobRun(conn.db, runId, 'SKIPPED_LOCKED', 0, 0, 'Advisory lock held');
    return {
      runId,
      status: 'SKIPPED_LOCKED',
      missingOrStaleCount: 0,
      rowsUpserted: 0
    };
  }

  const startedMs = Date.now();
  const runId = await createEtlJobRun(conn.db, {
    jobType: 'INTEGRITY_SYNC',
    status: 'RUNNING',
    engineVersion: ENGINE_VERSION,
    dateFrom: fromDate,
    dateTo: toDate
  });

  try {
    const gapRows = await conn.queryRaw<{ target_date: string }>(
      `(
         SELECT to_char(gs::date, 'YYYY-MM-DD') AS target_date
         FROM generate_series($1::date, $2::date, '1 day'::interval) AS gs
         EXCEPT
         SELECT to_char(gregorian_date, 'YYYY-MM-DD') AS target_date
         FROM daily_sky_ephemeris
         WHERE gregorian_date BETWEEN $1::date AND $2::date
       )
       UNION
       (
         SELECT to_char(gregorian_date, 'YYYY-MM-DD') AS target_date
         FROM daily_sky_ephemeris
         WHERE gregorian_date BETWEEN $1::date AND $2::date
           AND engine_version <> $3
       )
       ORDER BY target_date;`,
      [fromDate, toDate, ENGINE_VERSION]
    );

    const missingDates = gapRows.map((r) => String(r.target_date));
    if (missingDates.length === 0) {
      await finishEtlJobRun(conn.db, runId, 'SUCCEEDED', 0, Date.now() - startedMs);
      return {
        runId,
        status: 'SUCCEEDED',
        missingOrStaleCount: 0,
        rowsUpserted: 0
      };
    }

    // Group missing dates by year to reuse Year-Sweep VoC Moon efficiently
    const byYear = new Map<number, string[]>();
    for (const iso of missingDates) {
      const y = Number(iso.slice(0, 4));
      const list = byYear.get(y);
      if (list) {
        list.push(iso);
      } else {
        byYear.set(y, [iso]);
      }
    }

    let rowsUpserted = 0;
    for (const [year, dates] of byYear.entries()) {
      const vocByDate: Record<string, readonly MoonVocWindow[]> = computeYearSweepVocWindows(
        year,
        DEFAULT_OBSERVER.tzOffsetMin
      );
      const batch: DailySkyEphemeris[] = dates.map((iso) => {
        const civil = parseIsoDate(iso);
        return computeDailySkyEphemeris(civil, DEFAULT_OBSERVER, vocByDate[iso] ?? []);
      });
      rowsUpserted += await upsertDailySkyRows(conn.db, batch);
    }

    await finishEtlJobRun(conn.db, runId, 'SUCCEEDED', rowsUpserted, Date.now() - startedMs);
    return {
      runId,
      status: 'SUCCEEDED',
      missingOrStaleCount: missingDates.length,
      rowsUpserted
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await finishEtlJobRun(conn.db, runId, 'FAILED', 0, Date.now() - startedMs, msg);
    return {
      runId,
      status: 'FAILED',
      missingOrStaleCount: 0,
      rowsUpserted: 0,
      errorMessage: msg
    };
  } finally {
    await lock.release();
  }
}

export interface CacheCleanupJobResult {
  readonly runId: string;
  readonly status: 'SUCCEEDED' | 'FAILED' | 'SKIPPED_LOCKED';
  readonly deletedCacheRows: number;
  readonly deletedAuditRows: number;
  readonly errorMessage?: string | undefined;
}

export async function runCacheCleanup(
  conn: DbConnection,
  options: {
    readonly batchSize?: number | undefined;
    readonly lockKey?: string | undefined;
    readonly lockRegistry?: Set<string> | undefined;
  } = {}
): Promise<CacheCleanupJobResult> {
  const lockKey = options.lockKey ?? `${DEFAULT_ETL_LOCK_KEY}_cache_cleanup`;
  await bootstrapSchema(conn.db);

  const lock = await acquireEtlAdvisoryLock(conn, lockKey, options.lockRegistry);
  if (!lock.acquired) {
    const runId = await createEtlJobRun(conn.db, {
      jobType: 'CACHE_CLEANUP',
      status: 'SKIPPED_LOCKED',
      engineVersion: ENGINE_VERSION
    });
    await finishEtlJobRun(conn.db, runId, 'SKIPPED_LOCKED', 0, 0, 'Advisory lock held');
    return {
      runId,
      status: 'SKIPPED_LOCKED',
      deletedCacheRows: 0,
      deletedAuditRows: 0
    };
  }

  const startedMs = Date.now();
  const runId = await createEtlJobRun(conn.db, {
    jobType: 'CACHE_CLEANUP',
    status: 'RUNNING',
    engineVersion: ENGINE_VERSION
  });

  try {
    const res: CacheCleanupResult = await cleanupExpiredCacheAndAuditLogs(
      conn,
      options.batchSize ?? 5000
    );
    await finishEtlJobRun(
      conn.db,
      runId,
      'SUCCEEDED',
      res.deletedCacheRows + res.deletedAuditRows,
      Date.now() - startedMs
    );
    return {
      runId,
      status: 'SUCCEEDED',
      deletedCacheRows: res.deletedCacheRows,
      deletedAuditRows: res.deletedAuditRows
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await finishEtlJobRun(conn.db, runId, 'FAILED', 0, Date.now() - startedMs, msg);
    return {
      runId,
      status: 'FAILED',
      deletedCacheRows: 0,
      deletedAuditRows: 0,
      errorMessage: msg
    };
  } finally {
    await lock.release();
  }
}

export async function runVersionRebuild(
  conn: DbConnection,
  options: {
    readonly fromYear?: number | undefined;
    readonly toYear?: number | undefined;
    readonly lockKey?: string | undefined;
    readonly lockRegistry?: Set<string> | undefined;
  } = {}
): Promise<BackfillResult> {
  await bootstrapSchema(conn.db);
  await deleteCheckpointsForJobAndVersion(conn.db, 'VERSION_REBUILD', ENGINE_VERSION);
  return runBackfill(conn, {
    fromYear: options.fromYear ?? 1900,
    toYear: options.toYear ?? 2100,
    force: true,
    resume: false,
    jobType: 'VERSION_REBUILD',
    lockKey: options.lockKey,
    lockRegistry: options.lockRegistry
  });
}
