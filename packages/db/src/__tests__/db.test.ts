import { describe, expect, it, afterAll, beforeAll } from 'vitest';
import {
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  analyzeNatalAndNumerology,
  computeDailySkyEphemeris,
  evaluateWesternDailyRecommendation
} from '@western-astro/core';
import {
  bootstrapSchema,
  cleanupExpiredCacheAndAuditLogs,
  countDailySkyRows,
  createDbConnection,
  createProfile,
  deleteProfile,
  getDailySkiesInRange,
  getDailySkyByDate,
  getProfileById,
  getRecommendationCache,
  insertAuditLog,
  listProfiles,
  seedReferenceTables,
  updateProfile,
  upsertDailySkyRows,
  upsertRecommendationCache,
  type DbConnection
} from '../index.js';

describe('@western-astro/db', () => {
  let conn: DbConnection;

  beforeAll(async () => {
    conn = await createDbConnection({ pgliteDataDir: 'memory://' });
    await bootstrapSchema(conn.db);
    // Run bootstrap a second time to verify idempotency
    await bootstrapSchema(conn.db);
  });

  afterAll(async () => {
    await conn.close();
  });

  it('creates all 14 tables and seeds all 8 ref_* tables idempotently', async () => {
    const first = await seedReferenceTables(conn.db);
    const second = await seedReferenceTables(conn.db);
    expect(first).toEqual({
      refAstroElements: 4,
      refPlanets: 10,
      refZodiacSigns: 12,
      refPlanetaryDays: 7,
      refMajorAspects: 5,
      refNumerologyNumbers: 12,
      refIntentWeights: 7,
      refWholeSignHouses: 12
    });
    expect(second).toEqual(first);

    const tables = await conn.queryRaw<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;`
    );
    expect(tables.map((t) => t.table_name)).toHaveLength(14);
  });

  it('upserts and retrieves daily_sky_ephemeris accurately', async () => {
    const sky = computeDailySkyEphemeris({ year: 2026, month: 3, day: 5 }, DEFAULT_OBSERVER);
    const upserted = await upsertDailySkyRows(conn.db, [sky]);
    expect(upserted).toBe(1);

    // Idempotent re-upsert
    await upsertDailySkyRows(conn.db, [sky]);
    expect(await countDailySkyRows(conn.db)).toBe(1);

    const fetched = await getDailySkyByDate(conn.db, '2026-03-05');
    expect(fetched).not.toBeNull();
    expect(fetched?.planetaryDayRuler).toBe('Jupiter');
    expect(fetched?.sunriseLocal).toBe('06:14:02');
    expect(fetched?.retrogradePlanets).toContain('Mercury');
    expect(fetched?.planetaryHours).toHaveLength(24);
    expect(fetched?.dayHourMinutes).toBeCloseTo(sky.dayHourMinutes, 1);

    const range = await getDailySkiesInRange(conn.db, '2026-03-01', '2026-03-10');
    expect(Object.keys(range)).toEqual(['2026-03-05']);
  });

  it('supports profile CRUD, pagination, and explicit null clearing on PATCH', async () => {
    const analysis = analyzeNatalAndNumerology({
      birthDate: { year: 1992, month: 7, day: 29 },
      birthTime: { hour: 8, minute: 30, second: 0 },
      fullName: 'Nguyễn Minh Anh',
      timezoneOffsetMinutes: 420,
      latitude: 21.0285,
      longitude: 105.8542
    });

    const p1 = await createProfile(conn.db, {
      externalUserRef: 'user-a',
      fullName: 'Nguyễn Minh Anh',
      birthDate: '1992-07-29',
      birthTime: '08:30:00',
      timezone: 'Asia/Ho_Chi_Minh',
      timezoneOffsetMin: 420,
      latitude: 21.0285,
      longitude: 105.8542,
      astrologyConfidence: analysis.natalChart.astrologyConfidence,
      sunSignCode: analysis.natalChart.sunSign,
      ascendantSignCode: analysis.natalChart.ascendant?.sign ?? null,
      descendantSignCode: analysis.natalChart.descendant?.sign ?? null,
      mcSignCode: analysis.natalChart.mc?.sign ?? null,
      icSignCode: analysis.natalChart.ic?.sign ?? null,
      lifePathNumber: analysis.numerology.lifePathNumber,
      natalChartJson: analysis.natalChart,
      numerologyProfileJson: analysis.numerology,
      engineVersion: ENGINE_VERSION
    });

    const p2 = await createProfile(conn.db, {
      externalUserRef: 'user-b',
      fullName: null,
      birthDate: '1991-02-07',
      birthTime: null,
      timezone: 'Asia/Ho_Chi_Minh',
      timezoneOffsetMin: 420,
      latitude: null,
      longitude: null,
      astrologyConfidence: 'PARTIAL_NO_BIRTH_TIME',
      sunSignCode: 'AQUARIUS',
      ascendantSignCode: null,
      descendantSignCode: null,
      mcSignCode: null,
      icSignCode: null,
      lifePathNumber: 11,
      natalChartJson: analysis.natalChart,
      numerologyProfileJson: analysis.numerology,
      engineVersion: ENGINE_VERSION
    });

    expect(p1.astrologyConfidence).toBe('FULL_NATAL_CHART');
    expect(p1.ascendantSignCode).toBe('VIRGO');
    expect(p2.lifePathNumber).toBe(11);

    const listAll = await listProfiles(conn.db, { limit: 1, offset: 0 });
    expect(listAll.total).toBe(2);
    expect(listAll.items).toHaveLength(1);

    const listFiltered = await listProfiles(conn.db, { externalUserRef: 'user-a' });
    expect(listFiltered.total).toBe(1);
    expect(listFiltered.items[0]?.id).toBe(p1.id);

    // Explicit null clearing on update
    const partialAnalysis = analyzeNatalAndNumerology({
      birthDate: { year: 1992, month: 7, day: 29 },
      birthTime: null,
      fullName: null,
      timezoneOffsetMinutes: 420,
      latitude: null,
      longitude: null
    });

    const updated = await updateProfile(conn.db, p1.id, {
      fullName: null,
      birthTime: null,
      latitude: null,
      longitude: null,
      astrologyConfidence: partialAnalysis.natalChart.astrologyConfidence,
      sunSignCode: partialAnalysis.natalChart.sunSign,
      ascendantSignCode: null,
      descendantSignCode: null,
      mcSignCode: null,
      icSignCode: null,
      lifePathNumber: partialAnalysis.numerology.lifePathNumber,
      natalChartJson: partialAnalysis.natalChart,
      numerologyProfileJson: partialAnalysis.numerology,
      engineVersion: ENGINE_VERSION
    });

    expect(updated).not.toBeNull();
    expect(updated?.fullName).toBeNull();
    expect(updated?.birthTime).toBeNull();
    expect(updated?.latitude).toBeNull();
    expect(updated?.longitude).toBeNull();
    expect(updated?.astrologyConfidence).toBe('PARTIAL_NO_BIRTH_TIME');

    const fetched = await getProfileById(conn.db, p1.id);
    expect(fetched?.birthTime).toBeNull();

    expect(await deleteProfile(conn.db, p1.id)).toBe(true);
    expect(await deleteProfile(conn.db, p1.id)).toBe(false);
    expect(await getProfileById(conn.db, p1.id)).toBeNull();
  });

  it('caches recommendations, inserts audit logs, and cleans up expired rows', async () => {
    const rec = evaluateWesternDailyRecommendation(
      {
        birthDate: { year: 1992, month: 7, day: 29 },
        birthTime: { hour: 8, minute: 30, second: 0 },
        fullName: 'Nguyễn Minh Anh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      },
      {
        targetDate: { year: 2026, month: 3, day: 5 },
        intent: 'SIGN_CONTRACT'
      }
    );

    const hashA = 'a'.repeat(64);
    const hashB = 'b'.repeat(64);

    await upsertRecommendationCache(conn.db, {
      inputHash: hashA,
      engineVersion: ENGINE_VERSION,
      profileId: null,
      targetDate: '2026-03-05',
      intent: 'SIGN_CONTRACT',
      compatibilityScore: rec.recommendation.compatibilityScore,
      primaryElement: rec.recommendation.primaryElement,
      counterBalanceActivated: rec.counterBalance.activated,
      responseJson: rec,
      ttlMs: 60_000
    });

    await upsertRecommendationCache(conn.db, {
      inputHash: hashB,
      engineVersion: ENGINE_VERSION,
      profileId: null,
      targetDate: '2026-03-05',
      intent: 'SIGN_CONTRACT',
      compatibilityScore: rec.recommendation.compatibilityScore,
      primaryElement: rec.recommendation.primaryElement,
      counterBalanceActivated: rec.counterBalance.activated,
      responseJson: rec,
      ttlMs: -60_000
    });

    expect(await getRecommendationCache(conn.db, hashA, ENGINE_VERSION)).not.toBeNull();
    expect(await getRecommendationCache(conn.db, hashB, ENGINE_VERSION)).toBeNull();

    await insertAuditLog(conn.db, {
      requestId: '11111111-1111-4111-8111-111111111111',
      profileId: null,
      targetDate: '2026-03-05',
      intent: 'SIGN_CONTRACT',
      cacheHit: false,
      computeDurationMs: 12.345,
      engineVersion: ENGINE_VERSION
    });

    const cleanup = await cleanupExpiredCacheAndAuditLogs(conn, 100);
    expect(cleanup.deletedCacheRows).toBe(1);
    expect(cleanup.deletedAuditRows).toBe(0);
  });
});
