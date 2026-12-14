import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  countDailySkyRows,
  getDailySkyByDate,
  type DbConnection
} from '@western-astro/db';
import { createApp } from '../app.js';

describe('@western-astro/api integration tests', () => {
  let app: FastifyInstance;
  let conn: DbConnection;

  beforeAll(async () => {
    const created = await createApp({
      pgliteDataDir: 'memory://',
      skipAutoBootstrap: false
    });
    app = created.app;
    conn = created.conn;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('startup bootstrap pre-seeds 2024-2027 (1,461 rows) without writing etl_job_checkpoints', async () => {
    expect(await countDailySkyRows(conn.db)).toBe(1461);
    const cpRows = await conn.queryRaw<{ cnt: number | string }>(
      `SELECT COUNT(*)::int AS cnt FROM etl_job_checkpoints;`
    );
    expect(Number(cpRows[0]?.cnt ?? 0)).toBe(0);
  });

  it('GET /api/v1/health & /api/v1/openapi.json return valid responses and standard headers', async () => {
    const healthRes = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.headers['x-engine-version']).toBe('1.0.0');
    expect(healthRes.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
    expect(healthRes.headers['x-cache']).toBe('BYPASS');
    const health = healthRes.json();
    expect(health.status).toBe('ok');
    expect(health.dbMode).toBe('pglite');
    expect(health.skyRowsCount).toBe(1461);

    const openApiRes = await app.inject({ method: 'GET', url: '/api/v1/openapi.json' });
    expect(openApiRes.statusCode).toBe(200);
    const spec = openApiRes.json();
    expect(spec.openapi).toBe('3.1.0');
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/health',
        '/openapi.json',
        '/sky/{date}',
        '/planetary-hours/{date}',
        '/natal/analyze',
        '/recommendations/daily',
        '/recommendations/range',
        '/profiles',
        '/profiles/{id}'
      ])
    );
  });

  it('GET /api/v1/sky/:date serves DB HIT, lazy-caches MISS, and validates 400 vs 422', async () => {
    const hitRes = await app.inject({ method: 'GET', url: '/api/v1/sky/2026-03-05' });
    expect(hitRes.statusCode).toBe(200);
    expect(hitRes.headers['x-cache']).toBe('HIT');
    const sky = hitRes.json();
    expect(sky.planetaryDayRuler).toBe('Jupiter');
    expect(sky.sunriseLocal).toBe('06:14:02');
    expect(sky.retrogradePlanets).toContain('Mercury');

    // Outside pre-seeded 2024-2027 window -> MISS then HIT
    const missRes = await app.inject({ method: 'GET', url: '/api/v1/sky/1995-05-10' });
    expect(missRes.statusCode).toBe(200);
    expect(missRes.headers['x-cache']).toBe('MISS');

    const hit2Res = await app.inject({ method: 'GET', url: '/api/v1/sky/1995-05-10' });
    expect(hit2Res.statusCode).toBe(200);
    expect(hit2Res.headers['x-cache']).toBe('HIT');

    // Invalid calendar date -> 400 VALIDATION_ERROR
    const badCalRes = await app.inject({ method: 'GET', url: '/api/v1/sky/2026-02-30' });
    expect(badCalRes.statusCode).toBe(400);
    expect(badCalRes.json().error.code).toBe('VALIDATION_ERROR');

    // Out of 1900..2100 range -> 422 OUT_OF_SUPPORTED_DATE_RANGE
    const outLow = await app.inject({ method: 'GET', url: '/api/v1/sky/1899-12-31' });
    expect(outLow.statusCode).toBe(422);
    expect(outLow.json().error.code).toBe('OUT_OF_SUPPORTED_DATE_RANGE');

    const outHigh = await app.inject({ method: 'GET', url: '/api/v1/sky/2101-01-01' });
    expect(outHigh.statusCode).toBe(422);
    expect(outHigh.json().error.code).toBe('OUT_OF_SUPPORTED_DATE_RANGE');
  });

  it('GET /api/v1/planetary-hours/:date handles Hanoi cache HIT and custom observer BYPASS without overwriting Hanoi row', async () => {
    const hanoiRes = await app.inject({
      method: 'GET',
      url: '/api/v1/planetary-hours/2026-03-05'
    });
    expect(hanoiRes.statusCode).toBe(200);
    expect(hanoiRes.headers['x-cache']).toBe('HIT');
    const hanoiBody = hanoiRes.json();
    expect(hanoiBody.slots).toHaveLength(24);
    expect(hanoiBody.sunriseLocal).toBe('06:14:02');
    expect(hanoiBody.dataProvenance.skySource).toBe('DB_CACHE');

    const sydneyRes = await app.inject({
      method: 'GET',
      url: '/api/v1/planetary-hours/2026-03-05?lat=-33.8688&lon=151.2093&tzOffset=600'
    });
    expect(sydneyRes.statusCode).toBe(200);
    expect(sydneyRes.headers['x-cache']).toBe('BYPASS');
    const sydneyBody = sydneyRes.json();
    expect(sydneyBody.slots).toHaveLength(24);
    expect(sydneyBody.dataProvenance.skySource).toBe('CORE_COMPUTED');
    expect(sydneyBody.sunriseLocal).not.toBe('06:14:02');

    // Hanoi row in DB must remain untouched
    const dbHanoi = await getDailySkyByDate(conn.db, '2026-03-05');
    expect(dbHanoi?.observer.latitude).toBe(21.0285);
    expect(dbHanoi?.sunriseLocal).toBe('06:14:02');

    // Out-of-bounds latitude > 66 -> 400
    const badLat = await app.inject({
      method: 'GET',
      url: '/api/v1/planetary-hours/2026-03-05?lat=70'
    });
    expect(badLat.statusCode).toBe(400);
    expect(badLat.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/natal/analyze computes full chart, partial fallback, and rejects invalid inputs', async () => {
    const fullRes = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: {
        birthDate: '1992-07-29',
        birthTime: '08:30:00',
        fullName: 'Nguyễn Minh Anh',
        timezone: 'Asia/Ho_Chi_Minh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      }
    });
    expect(fullRes.statusCode).toBe(200);
    const fullBody = fullRes.json();
    expect(fullBody.natalChart.astrologyConfidence).toBe('FULL_NATAL_CHART');
    expect(fullBody.natalChart.ascendant.sign).toBe('VIRGO');
    expect(fullBody.numerology.lifePathNumber).toBe(3);
    expect(fullBody.numerology.expressionNumber).toBe(9);
    expect(fullBody.numerology.soulUrgeNumber).toBe(9);

    const partialRes = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: {
        birthDate: '1992-07-29',
        birthTime: null,
        fullName: null,
        latitude: null,
        longitude: null
      }
    });
    expect(partialRes.statusCode).toBe(200);
    const partialBody = partialRes.json();
    expect(partialBody.natalChart.astrologyConfidence).toBe('PARTIAL_NO_BIRTH_TIME');
    expect(partialBody.natalChart.ascendant).toBeNull();
    expect(partialBody.natalChart.houses).toBeNull();

    // Invalid IANA timezone -> 422 INVALID_TIMEZONE
    const badTz = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: {
        birthDate: '1992-07-29',
        timezone: 'Mars/Olympus'
      }
    });
    expect(badTz.statusCode).toBe(422);
    expect(badTz.json().error.code).toBe('INVALID_TIMEZONE');

    // Invalid leap-year date -> 400 VALIDATION_ERROR
    const badDate = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: {
        birthDate: '2025-02-29'
      }
    });
    expect(badDate.statusCode).toBe(400);
    expect(badDate.json().error.code).toBe('VALIDATION_ERROR');

    // Latitude > 66 -> 400 VALIDATION_ERROR
    const badLat = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: {
        birthDate: '1992-07-29',
        latitude: 66.5,
        longitude: 105.8542
      }
    });
    expect(badLat.statusCode).toBe(400);
    expect(badLat.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/recommendations/daily supports cache MISS/HIT, custom observer BYPASS, and error envelopes', async () => {
    const payload = {
      targetDate: '2026-03-05',
      intent: 'SIGN_CONTRACT',
      birthProfile: {
        birthDate: '1992-07-29',
        birthTime: '08:30:00',
        fullName: 'Nguyễn Minh Anh',
        timezone: 'Asia/Ho_Chi_Minh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      }
    };

    const r1 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload
    });
    expect(r1.statusCode).toBe(200);
    expect(r1.headers['x-cache']).toBe('MISS');
    const b1 = r1.json();
    expect(b1.counterBalance.activated).toBe(true);
    expect(b1.recommendation.primaryElement).toBe('EARTH');
    expect(b1.dataProvenance.skySource).toBe('DB_CACHE');
    expect(Object.keys(b1.causalReport)).toHaveLength(7);

    const r2 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload
    });
    expect(r2.statusCode).toBe(200);
    expect(r2.headers['x-cache']).toBe('HIT');
    expect(r2.json()).toEqual(b1);

    // Custom observer bypasses daily_sky_ephemeris without overwriting Hanoi row
    const customRes = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        ...payload,
        observerLat: -33.8688,
        observerLon: 151.2093,
        observerTzOffsetMinutes: 600
      }
    });
    expect(customRes.statusCode).toBe(200);
    expect(customRes.headers['x-cache']).toBe('BYPASS');
    expect(customRes.json().dataProvenance.skySource).toBe('CORE_COMPUTED');

    const dbHanoi = await getDailySkyByDate(conn.db, '2026-03-05');
    expect(dbHanoi?.observer.latitude).toBe(21.0285);

    // XOR violation -> 400 VALIDATION_ERROR
    const xorBoth = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        ...payload,
        profileId: '11111111-1111-4111-8111-111111111111'
      }
    });
    expect(xorBoth.statusCode).toBe(400);
    expect(xorBoth.json().error.code).toBe('VALIDATION_ERROR');

    // Missing profile -> 404 PROFILE_NOT_FOUND
    const notFound = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        targetDate: '2026-03-05',
        intent: 'GENERAL',
        profileId: '11111111-1111-4111-8111-111111111111'
      }
    });
    expect(notFound.statusCode).toBe(404);
    expect(notFound.json().error.code).toBe('PROFILE_NOT_FOUND');

    // Malformed JSON -> 400 VALIDATION_ERROR
    const malformed = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      headers: { 'content-type': 'application/json' },
      payload: '{bad json'
    });
    expect(malformed.statusCode).toBe(400);
    expect(malformed.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/recommendations/range handles valid range, custom bypass, endDate < startDate (400), and > 31 days (422)', async () => {
    const birthProfile = {
      birthDate: '1992-07-29',
      birthTime: '08:30:00',
      fullName: 'Nguyễn Minh Anh',
      timezone: 'Asia/Ho_Chi_Minh',
      timezoneOffsetMinutes: 420,
      latitude: 21.0285,
      longitude: 105.8542
    };

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: {
        startDate: '2026-03-05',
        endDate: '2026-03-07',
        intent: 'SIGN_CONTRACT',
        birthProfile
      }
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['x-cache']).toBe('HIT');
    const body = res.json();
    expect(body.totalDays).toBe(3);
    expect(body.items).toHaveLength(3);
    expect(body.bestDays.length).toBeGreaterThan(0);

    const bypassRes = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: {
        startDate: '2026-03-05',
        endDate: '2026-03-06',
        intent: 'GENERAL',
        observerLat: 51.5074,
        observerLon: -0.1278,
        observerTzOffsetMinutes: 0,
        birthProfile
      }
    });
    expect(bypassRes.statusCode).toBe(200);
    expect(bypassRes.headers['x-cache']).toBe('BYPASS');

    const badOrder = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: {
        startDate: '2026-03-10',
        endDate: '2026-03-05',
        birthProfile
      }
    });
    expect(badOrder.statusCode).toBe(400);
    expect(badOrder.json().error.code).toBe('VALIDATION_ERROR');

    const tooLarge = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: {
        startDate: '2026-03-01',
        endDate: '2026-04-05',
        birthProfile
      }
    });
    expect(tooLarge.statusCode).toBe(422);
    expect(tooLarge.json().error.code).toBe('RANGE_TOO_LARGE');
  });

  it('CRUD /api/v1/profiles supports pagination, profileId recommendation, PATCH null clearing, and DELETE', async () => {
    const p1Res = await app.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: {
        externalUserRef: 'team-member-1',
        birthDate: '1992-07-29',
        birthTime: '08:30:00',
        fullName: 'Nguyễn Minh Anh',
        timezone: 'Asia/Ho_Chi_Minh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      }
    });
    expect(p1Res.statusCode).toBe(201);
    const p1 = p1Res.json();
    expect(p1.astrologyConfidence).toBe('FULL_NATAL_CHART');
    expect(p1.ascendantSignCode).toBe('VIRGO');

    const p2Res = await app.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: {
        externalUserRef: 'team-member-2',
        birthDate: '1991-02-07',
        birthTime: null,
        fullName: 'Lê Hoàng Vy'
      }
    });
    expect(p2Res.statusCode).toBe(201);
    const p2 = p2Res.json();
    expect(p2.lifePathNumber).toBe(11);

    // Pagination envelope
    const listPage1 = await app.inject({
      method: 'GET',
      url: '/api/v1/profiles?limit=1&offset=0'
    });
    expect(listPage1.statusCode).toBe(200);
    const page1 = listPage1.json();
    expect(page1.total).toBe(2);
    expect(page1.limit).toBe(1);
    expect(page1.offset).toBe(0);
    expect(page1.items).toHaveLength(1);

    const listFiltered = await app.inject({
      method: 'GET',
      url: '/api/v1/profiles?externalUserRef=team-member-1'
    });
    expect(listFiltered.statusCode).toBe(200);
    expect(listFiltered.json().total).toBe(1);
    expect(listFiltered.json().items[0].id).toBe(p1.id);

    // Use profileId in recommendations/daily
    const recByProfile = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        targetDate: '2026-03-05',
        intent: 'SIGN_CONTRACT',
        profileId: p1.id
      }
    });
    expect(recByProfile.statusCode).toBe(200);
    expect(recByProfile.json().natalSummary.sunSign).toBe('LEO');

    // PATCH with explicit null clearing
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${p1.id}`,
      payload: {
        birthTime: null,
        fullName: null,
        latitude: null,
        longitude: null
      }
    });
    expect(patchRes.statusCode).toBe(200);
    const patched = patchRes.json();
    expect(patched.birthTime).toBeNull();
    expect(patched.fullName).toBeNull();
    expect(patched.latitude).toBeNull();
    expect(patched.longitude).toBeNull();
    expect(patched.astrologyConfidence).toBe('PARTIAL_NO_BIRTH_TIME');
    expect(patched.ascendantSignCode).toBeNull();
    expect(patched.numerologyProfileJson.expressionNumber).toBeNull();

    // Invalid UUID -> 400
    const badId = await app.inject({ method: 'GET', url: '/api/v1/profiles/not-a-uuid' });
    expect(badId.statusCode).toBe(400);
    expect(badId.json().error.code).toBe('VALIDATION_ERROR');

    // DELETE -> 204, then GET -> 404
    const delRes = await app.inject({ method: 'DELETE', url: `/api/v1/profiles/${p1.id}` });
    expect(delRes.statusCode).toBe(204);

    const afterDel = await app.inject({ method: 'GET', url: `/api/v1/profiles/${p1.id}` });
    expect(afterDel.statusCode).toBe(404);
    expect(afterDel.json().error.code).toBe('PROFILE_NOT_FOUND');
  });
});
