import {
  DEFAULT_OBSERVER,
  addDaysToCivilDate,
  computeDailySkyEphemeris,
  computeYearSweepVocWindows,
  formatIsoDate,
  type CivilDate,
  type DailySkyEphemeris
} from '@western-astro/core';
import {
  bootstrapSchema,
  countDailySkyRows,
  seedReferenceTables,
  upsertDailySkyRows,
  type DbConnection
} from '@western-astro/db';

export const PRESEED_START_YEAR = 2024;
export const PRESEED_END_YEAR = 2027;

export interface ApiBootstrapResult {
  readonly skyRowsCountBefore: number;
  readonly preseededRows: number;
}

/**
 * Startup bootstrap for apps/api:
 * 1. Idempotent DDL schema creation
 * 2. Idempotent 8 ref_* table seeding from @western-astro/core
 * 3. Fast 2024-2027 sky pre-seeding ONLY when daily_sky_ephemeris is empty
 *    (NEVER writes to etl_job_checkpoints so worker etl:backfill --resume stays accurate)
 */
export async function runApiStartupBootstrap(conn: DbConnection): Promise<ApiBootstrapResult> {
  await bootstrapSchema(conn.db);
  await seedReferenceTables(conn.db);

  const existingCount = await countDailySkyRows(conn.db);
  if (existingCount > 0) {
    return {
      skyRowsCountBefore: existingCount,
      preseededRows: 0
    };
  }

  let preseededRows = 0;
  for (let year = PRESEED_START_YEAR; year <= PRESEED_END_YEAR; year += 1) {
    const vocByDate = computeYearSweepVocWindows(year, DEFAULT_OBSERVER.tzOffsetMin);
    const batch: DailySkyEphemeris[] = [];
    let cursor: CivilDate = { year, month: 1, day: 1 };
    while (cursor.year === year) {
      const iso = formatIsoDate(cursor);
      batch.push(computeDailySkyEphemeris(cursor, DEFAULT_OBSERVER, vocByDate[iso] ?? []));
      cursor = addDaysToCivilDate(cursor, 1);
    }
    preseededRows += await upsertDailySkyRows(conn.db, batch, 200);
  }

  return {
    skyRowsCountBefore: 0,
    preseededRows
  };
}
