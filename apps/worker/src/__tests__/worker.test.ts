import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENGINE_VERSION, evaluateWesternDailyRecommendation } from '@western-astro/core';
import {
  bootstrapSchema,
  countDailySkyRows,
  createDbConnection,
  getCompletedCheckpointYears,
  seedReferenceTables,
  upsertRecommendationCache,
  type DbConnection
} from '@western-astro/db';
import {
  acquireEtlAdvisoryLock,
  runBackfill,
  runCacheCleanup,
  runIntegritySync,
  startScheduler,
  verifyDataQualityGates
} from '../index.js';

describe('@western-astro/worker (TC-10 & ETL Pipeline)', () => {
  let conn: DbConnection;

  beforeAll(async () => {
    conn = await createDbConnection({ pgliteDataDir: 'memory://' });
    await bootstrapSchema(conn.db);
    await seedReferenceTables(conn.db);
  });

  afterAll(async () => {
    await conn.close();
  });

  it('TC-10.1: concurrent worker returns SKIPPED_LOCKED when advisory lock is held', async () => {
    const lockRegistry = new Set<string>();
    const lock = await acquireEtlAdvisoryLock(conn, 'test_lock_tc10', lockRegistry);
    expect(lock.acquired).toBe(true);

    try {
      const concurrentRun = await runBackfill(conn, {
        fromYear: 2024,
        toYear: 2024,
        lockKey: 'test_lock_tc10',
        lockRegistry
      });
      expect(concurrentRun.status).toBe('SKIPPED_LOCKED');
      expect(concurrentRun.rowsUpserted).toBe(0);

      const jobRows = await conn.queryRaw<{ status: string }>(
        `SELECT status FROM etl_job_runs WHERE id = $1::uuid;`,
        [concurrentRun.runId]
      );
      expect(jobRows[0]?.status).toBe('SKIPPED_LOCKED');
    } finally {
      await lock.release();
    }
  });

  it('TC-10.2: simulated failure in 2025 resumes cleanly via --resume and completes 2025..2026', async () => {
    const lockRegistry = new Set<string>();
    const failedRun = await runBackfill(conn, {
      fromYear: 2024,
      toYear: 2026,
      retryDelaysMs: [0],
      lockKey: 'test_lock_resume',
      lockRegistry,
      onBeforeYearLoad(year) {
        if (year === 2025) {
          throw new Error('Simulated transient failure at 2025');
        }
      }
    });

    expect(failedRun.status).toBe('FAILED');
    expect(failedRun.processedYears).toEqual([2024]);
    expect(failedRun.rowsUpserted).toBe(366);

    const completedBeforeResume = await getCompletedCheckpointYears(
      conn.db,
      'FULL_BACKFILL',
      ENGINE_VERSION
    );
    expect([...completedBeforeResume]).toEqual([2024]);

    const resumedRun = await runBackfill(conn, {
      fromYear: 2024,
      toYear: 2026,
      resume: true,
      lockKey: 'test_lock_resume',
      lockRegistry
    });

    expect(resumedRun.status).toBe('SUCCEEDED');
    expect(resumedRun.skippedYears).toEqual([2024]);
    expect(resumedRun.processedYears).toEqual([2025, 2026]);
    expect(resumedRun.rowsUpserted).toBe(730);
    expect(resumedRun.verification?.passed).toBe(true);
    expect(resumedRun.verification?.actualCount).toBe(1096);
  });

  it('TC-10.3: idempotent --force run twice keeps 1,096 rows and passes all 5 Data Quality Gates', async () => {
    const lockRegistry = new Set<string>();

    const r1 = await runBackfill(conn, {
      fromYear: 2024,
      toYear: 2026,
      force: true,
      lockKey: 'test_lock_idempotent',
      lockRegistry
    });
    expect(r1.status).toBe('SUCCEEDED');
    expect(await countDailySkyRows(conn.db)).toBe(1096);

    const r2 = await runBackfill(conn, {
      fromYear: 2024,
      toYear: 2026,
      force: true,
      lockKey: 'test_lock_idempotent',
      lockRegistry
    });
    expect(r2.status).toBe('SUCCEEDED');
    expect(await countDailySkyRows(conn.db)).toBe(1096);

    const report = await verifyDataQualityGates(conn, { fromYear: 2024, toYear: 2026 });
    expect(report.passed).toBe(true);
    expect(report.expectedCount).toBe(1096);
    expect(report.actualCount).toBe(1096);
    expect(report.missingDatesSample).toEqual([]);
    expect(report.invalidFormatCount).toBe(0);
    expect(report.staleVersionCount).toBe(0);
    expect(report.spotCheckErrors).toEqual([]);
  });

  it('integrity-sync repairs missing date gaps and cache-cleanup purges expired rows', async () => {
    await conn.queryRaw(`DELETE FROM daily_sky_ephemeris WHERE gregorian_date = DATE '2026-03-05';`);
    const beforeGate = await verifyDataQualityGates(conn, { fromYear: 2024, toYear: 2026 });
    expect(beforeGate.passed).toBe(false);
    expect(beforeGate.missingDatesSample).toContain('2026-03-05');

    const syncRes = await runIntegritySync(conn, { fromYear: 2024, toYear: 2026 });
    expect(syncRes.status).toBe('SUCCEEDED');
    expect(syncRes.missingOrStaleCount).toBe(1);
    expect(syncRes.rowsUpserted).toBe(1);

    const afterGate = await verifyDataQualityGates(conn, { fromYear: 2024, toYear: 2026 });
    expect(afterGate.passed).toBe(true);

    const rec = evaluateWesternDailyRecommendation(
      {
        birthDate: { year: 1992, month: 7, day: 29 },
        birthTime: { hour: 8, minute: 30, second: 0 },
        fullName: 'Nguyễn Minh Anh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      },
      { targetDate: { year: 2026, month: 3, day: 5 }, intent: 'SIGN_CONTRACT' }
    );
    await upsertRecommendationCache(conn.db, {
      inputHash: 'c'.repeat(64),
      engineVersion: ENGINE_VERSION,
      profileId: null,
      targetDate: '2026-03-05',
      intent: 'SIGN_CONTRACT',
      compatibilityScore: rec.recommendation.compatibilityScore,
      primaryElement: rec.recommendation.primaryElement,
      counterBalanceActivated: rec.counterBalance.activated,
      responseJson: rec,
      ttlMs: -5000
    });

    const cleanupRes = await runCacheCleanup(conn, { batchSize: 100 });
    expect(cleanupRes.status).toBe('SUCCEEDED');
    expect(cleanupRes.deletedCacheRows).toBe(1);
  });

  it('starts and stops croner scheduler cleanly', async () => {
    const schedulerConn = await createDbConnection({ pgliteDataDir: 'memory://' });
    const handle = startScheduler(schedulerConn);
    expect(handle.integrityJob).toBeDefined();
    expect(handle.cleanupJob).toBeDefined();
    await handle.stop();
  });
});
