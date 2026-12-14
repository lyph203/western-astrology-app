import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { getDailySkyByDate, type DbConnection } from '@western-astro/db';
import { createApp } from '../app.js';

interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

function assertStandardHeaders(
  headers: Record<string, number | string | string[] | undefined>,
  expectedCache?: 'HIT' | 'MISS' | 'BYPASS'
): void {
  expect(headers['x-request-id']).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  );
  expect(headers['x-engine-version']).toBe('1.0.0');
  if (expectedCache !== undefined) {
    expect(headers['x-cache']).toBe(expectedCache);
  } else {
    expect(['HIT', 'MISS', 'BYPASS']).toContain(headers['x-cache']);
  }
}

function assertCausalReportAndBreakdown(body: {
  causalReport: {
    overview: string;
    whyScore: string;
    whyColors: string;
    whyNumbers: string;
    whyGoldenHours: string;
    whySpaceAtmosphere: string;
    whyVisibleVsHidden: string;
  };
  recommendation: {
    compatibilityScore: number;
    scoreBreakdown: {
      baseScore: number;
      planetaryDayDelta: number;
      transitsAspectsDelta: number;
      retrogradeVocDelta: number;
      elementalDelta: number;
      numerologyDelta: number;
      rawTotal: number;
      clampedScore: number;
    };
  };
}): void {
  const fields = Object.values(body.causalReport);
  expect(fields).toHaveLength(7);
  for (const txt of fields) {
    expect(txt.trim().length).toBeGreaterThan(20);
    expect(txt).not.toMatch(/\{[a-zA-Z0-9_]+\}/);
    expect(txt).not.toContain('undefined');
    expect(txt).not.toContain('NaN');
  }

  const sb = body.recommendation.scoreBreakdown;
  const expectedRaw =
    sb.baseScore +
    sb.planetaryDayDelta +
    sb.transitsAspectsDelta +
    sb.retrogradeVocDelta +
    sb.elementalDelta +
    sb.numerologyDelta;
  expect(sb.rawTotal).toBe(expectedRaw);
  expect(sb.clampedScore).toBe(Math.max(0, Math.min(100, Math.round(sb.rawTotal))));
  expect(body.recommendation.compatibilityScore).toBe(sb.clampedScore);
}

describe('@western-astro/api Black-Box Acceptance Suite (FR-01..FR-14, TC-01..TC-09)', () => {
  let app: FastifyInstance;
  let conn: DbConnection;

  beforeAll(async () => {
    const created = await createApp({
      pgliteDataDir: 'memory://',
      skipAutoBootstrap: false,
      rateLimitMax: 2000
    });
    app = created.app;
    conn = created.conn;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  }, 30_000);

  it('FR-12 / OpenAPI: GET /health and GET /openapi.json expose all endpoints and standard headers', async () => {
    const healthRes = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(healthRes.statusCode).toBe(200);
    assertStandardHeaders(healthRes.headers, 'BYPASS');
    const health = healthRes.json<{
      status: string;
      engineVersion: string;
      dbMode: string;
      skyRowsCount: number;
    }>();
    expect(health.status).toBe('ok');
    expect(health.engineVersion).toBe('1.0.0');
    expect(health.dbMode).toBe('pglite');
    expect(health.skyRowsCount).toBe(1461);

    const openApiRes = await app.inject({ method: 'GET', url: '/api/v1/openapi.json' });
    expect(openApiRes.statusCode).toBe(200);
    assertStandardHeaders(openApiRes.headers, 'BYPASS');
    const spec = openApiRes.json<{
      openapi: string;
      info: { version: string };
      paths: Record<string, unknown>;
    }>();
    expect(spec.openapi).toBe('3.1.0');
    expect(spec.info.version).toBe('1.0.0');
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

  it('TC-01 & TC-02: Vernal Equinox Cusp (2026-03-20) & Full Natal Chart (1992-07-29 Hanoi) via POST /natal/analyze', async () => {
    const beforeRes = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: {
        birthDate: '2026-03-20',
        birthTime: '21:35:36',
        timezone: 'Asia/Ho_Chi_Minh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      }
    });
    expect(beforeRes.statusCode).toBe(200);
    assertStandardHeaders(beforeRes.headers, 'BYPASS');
    const before = beforeRes.json<{
      natalChart: { sunSign: string; planets: { Sun: { elonDeg: number } } };
    }>();
    expect(before.natalChart.sunSign).toBe('PISCES');
    expect(before.natalChart.planets.Sun.elonDeg).toBeCloseTo(359.9931, 2);

    const afterRes = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: {
        birthDate: '2026-03-20',
        birthTime: '21:55:36',
        timezone: 'Asia/Ho_Chi_Minh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      }
    });
    expect(afterRes.statusCode).toBe(200);
    const after = afterRes.json<{
      natalChart: { sunSign: string; planets: { Sun: { elonDeg: number } } };
    }>();
    expect(after.natalChart.sunSign).toBe('ARIES');
    expect(after.natalChart.planets.Sun.elonDeg).toBeCloseTo(0.0069, 2);

    // TC-02: 1992-07-29 08:30:00+07:00 Hanoi
    const tc02Res = await app.inject({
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
    expect(tc02Res.statusCode).toBe(200);
    const tc02 = tc02Res.json<{
      natalChart: {
        astrologyConfidence: string;
        ascendant: { deg: number; sign: string } | null;
        descendant: { deg: number; sign: string } | null;
        mc: { deg: number; sign: string } | null;
        ic: { deg: number; sign: string } | null;
        chartRuler: string;
        planets: {
          Sun: { elonDeg: number; zodiacSign: string; houseNumber: number };
          Moon: { elonDeg: number; zodiacSign: string; houseNumber: number; dignity: string };
          Mercury: { elonDeg: number; zodiacSign: string; houseNumber: number; isRetrograde: boolean };
          Jupiter: { elonDeg: number; zodiacSign: string; houseNumber: number; dignity: string };
          Saturn: { elonDeg: number; zodiacSign: string; houseNumber: number; dignity: string; isRetrograde: boolean };
        };
      };
      baseline: {
        visibleVsHiddenProfile: {
          mode: string;
          visible: { house1Planets: string[] };
          hidden: { house12Planets: string[] };
        };
      };
    }>();
    expect(tc02.natalChart.astrologyConfidence).toBe('FULL_NATAL_CHART');
    expect(tc02.baseline.visibleVsHiddenProfile.mode).toBe('FULL_FOUR_ANGLES');
    expect(tc02.natalChart.ascendant?.deg).toBeCloseTo(166.3044, 2);
    expect(tc02.natalChart.ascendant?.sign).toBe('VIRGO');
    expect(tc02.natalChart.descendant?.deg).toBeCloseTo(346.3044, 2);
    expect(tc02.natalChart.descendant?.sign).toBe('PISCES');
    expect(tc02.natalChart.mc?.deg).toBeCloseTo(76.4784, 2);
    expect(tc02.natalChart.mc?.sign).toBe('GEMINI');
    expect(tc02.natalChart.ic?.deg).toBeCloseTo(256.4784, 2);
    expect(tc02.natalChart.ic?.sign).toBe('SAGITTARIUS');
    expect(tc02.natalChart.chartRuler).toBe('Mercury');

    expect(tc02.natalChart.planets.Sun.elonDeg).toBeCloseTo(126.1859, 2);
    expect(tc02.natalChart.planets.Sun.houseNumber).toBe(12);
    expect(tc02.natalChart.planets.Moon.houseNumber).toBe(11);
    expect(tc02.natalChart.planets.Moon.dignity).toBe('DOMICILE');
    expect(tc02.natalChart.planets.Mercury.isRetrograde).toBe(true);
    expect(tc02.natalChart.planets.Jupiter.houseNumber).toBe(1);
    expect(tc02.natalChart.planets.Jupiter.dignity).toBe('DETRIMENT');
    expect(tc02.natalChart.planets.Saturn.houseNumber).toBe(6);
    expect(tc02.natalChart.planets.Saturn.dignity).toBe('DOMICILE');
    expect(tc02.natalChart.planets.Saturn.isRetrograde).toBe(true);
    expect(tc02.baseline.visibleVsHiddenProfile.visible.house1Planets).toContain('Jupiter');
    expect(tc02.baseline.visibleVsHiddenProfile.hidden.house12Planets).toEqual(
      expect.arrayContaining(['Sun', 'Mercury', 'Venus'])
    );
  });

  it('TC-03: Missing birthTime/coords fallback (no Sunrise Chart) via POST /recommendations/daily', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        targetDate: '2026-03-05',
        intent: 'GENERAL',
        birthProfile: {
          birthDate: '1992-07-29',
          birthTime: null,
          latitude: null,
          longitude: null
        }
      }
    });
    expect(res.statusCode).toBe(200);
    const body = res.json<{
      natalSummary: {
        astrologyConfidence: string;
        ascendant: unknown;
        descendant: unknown;
        mc: unknown;
        ic: unknown;
        sunSign: string;
        chartRuler: string;
        visibleVsHiddenProfile: { mode: string };
      };
      explanations: Array<{ code: string }>;
      recommendation: {
        compatibilityScore: number;
        scoreBreakdown: {
          baseScore: number;
          planetaryDayDelta: number;
          transitsAspectsDelta: number;
          retrogradeVocDelta: number;
          elementalDelta: number;
          numerologyDelta: number;
          rawTotal: number;
          clampedScore: number;
        };
      };
      causalReport: {
        overview: string;
        whyScore: string;
        whyColors: string;
        whyNumbers: string;
        whyGoldenHours: string;
        whySpaceAtmosphere: string;
        whyVisibleVsHidden: string;
      };
    }>();

    expect(body.natalSummary.astrologyConfidence).toBe('PARTIAL_NO_BIRTH_TIME');
    expect(body.natalSummary.ascendant).toBeNull();
    expect(body.natalSummary.descendant).toBeNull();
    expect(body.natalSummary.mc).toBeNull();
    expect(body.natalSummary.ic).toBeNull();
    expect(body.natalSummary.sunSign).toBe('LEO');
    expect(body.natalSummary.chartRuler).toBe('Sun');
    expect(body.natalSummary.visibleVsHiddenProfile.mode).toBe('SUN_MOON_POLARITY_FALLBACK');
    expect(body.explanations.map((e) => e.code)).toEqual(
      expect.arrayContaining([
        'MISSING_BIRTH_TIME_FALLBACK',
        'VISIBLE_HIDDEN_FALLBACK_NO_ANGLES',
        'FULL_NAME_NUMEROLOGY_SKIPPED'
      ])
    );
    assertCausalReportAndBreakdown(body);
  });

  it('TC-04 (a, b): 24 unequal Chaldean Planetary Hours via GET /planetary-hours/:date', async () => {
    const mar5Res = await app.inject({
      method: 'GET',
      url: '/api/v1/planetary-hours/2026-03-05'
    });
    expect(mar5Res.statusCode).toBe(200);
    assertStandardHeaders(mar5Res.headers, 'HIT');
    const mar5 = mar5Res.json<{
      planetaryDayRuler: string;
      sunriseLocal: string;
      sunsetLocal: string;
      nextSunriseLocal: string;
      dayHourMinutes: number;
      nightHourMinutes: number;
      slots: Array<{ hourNumber: number; period: string; ruler: string }>;
    }>();
    expect(mar5.planetaryDayRuler).toBe('Jupiter');
    expect(mar5.sunriseLocal).toBe('06:14:02');
    expect(mar5.sunsetLocal).toBe('18:02:25');
    expect(mar5.nextSunriseLocal).toBe('06:13:13');
    expect(mar5.dayHourMinutes).toBeCloseTo(59.03, 1);
    expect(mar5.nightHourMinutes).toBeCloseTo(60.9, 1);
    expect(mar5.slots).toHaveLength(24);
    expect(mar5.slots[0]?.ruler).toBe('Jupiter');
    expect(mar5.slots[1]?.ruler).toBe('Mars');
    expect(mar5.slots[11]?.ruler).toBe('Mercury');
    expect(mar5.slots[12]?.ruler).toBe('Moon');
    expect(mar5.slots[12]?.period).toBe('NIGHT');
    expect(mar5.slots[23]?.ruler).toBe('Sun');

    const dec14Res = await app.inject({
      method: 'GET',
      url: '/api/v1/planetary-hours/2026-12-14'
    });
    expect(dec14Res.statusCode).toBe(200);
    const dec14 = dec14Res.json<{
      planetaryDayRuler: string;
      sunriseLocal: string;
      sunsetLocal: string;
      dayHourMinutes: number;
      nightHourMinutes: number;
      slots: Array<{ ruler: string }>;
    }>();
    expect(dec14.planetaryDayRuler).toBe('Moon');
    expect(dec14.sunriseLocal).toBe('06:24:57');
    expect(dec14.sunsetLocal).toBe('17:17:09');
    expect(dec14.dayHourMinutes).toBeCloseTo(54.35, 1);
    expect(dec14.nightHourMinutes).toBeCloseTo(65.7, 1);
    expect(dec14.slots[0]?.ruler).toBe('Moon');
    expect(dec14.slots[12]?.ruler).toBe('Venus');
    expect(dec14.slots[23]?.ruler).toBe('Jupiter');
  });

  it('TC-05, TC-08 & TC-09: Hard aspects + Mercury Rx Counter-Balance EARTH, Saturn #1 golden hour, determinism & 7-field CausalReport', async () => {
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

    const res1 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload
    });
    expect(res1.statusCode).toBe(200);
    assertStandardHeaders(res1.headers, 'MISS');

    const body = res1.json<{
      skySummary: { retrogradePlanets: string[] };
      counterBalance: { activated: boolean; balancingElement: string | null };
      recommendation: {
        compatibilityScore: number;
        primaryElement: string;
        avoidElements: string[];
        planetaryHours: {
          goldenHours: Array<{ hourNumber: number; ruler: string; score: number }>;
          cautionHours: Array<{ hourNumber: number; ruler: string; reason: string }>;
        };
        scoreBreakdown: {
          baseScore: number;
          planetaryDayDelta: number;
          transitsAspectsDelta: number;
          retrogradeVocDelta: number;
          elementalDelta: number;
          numerologyDelta: number;
          rawTotal: number;
          clampedScore: number;
        };
      };
      explanations: Array<{ code: string }>;
      causalReport: {
        overview: string;
        whyScore: string;
        whyColors: string;
        whyNumbers: string;
        whyGoldenHours: string;
        whySpaceAtmosphere: string;
        whyVisibleVsHidden: string;
      };
    }>();

    expect(body.skySummary.retrogradePlanets).toContain('Mercury');
    expect(body.counterBalance.activated).toBe(true);
    expect(body.counterBalance.balancingElement).toBe('EARTH');
    expect(body.recommendation.primaryElement).toBe('EARTH');
    expect(body.recommendation.avoidElements).toContain('AIR');

    const goldenRulers = body.recommendation.planetaryHours.goldenHours.map((h) => h.ruler);
    expect(goldenRulers).not.toContain('Mercury');
    expect(body.recommendation.planetaryHours.goldenHours[0]?.ruler).toBe('Saturn');
    expect(body.recommendation.planetaryHours.goldenHours[0]?.score).toBe(72);

    const cautionNums = body.recommendation.planetaryHours.cautionHours.map((h) => h.hourNumber);
    expect(cautionNums).toEqual(expect.arrayContaining([5, 12]));

    const codes = body.explanations.map((e) => e.code);
    expect(codes).toContain('RETROGRADE_CAUTION');
    expect(codes).toContain('COUNTER_BALANCE_ACTIVATED');
    expect(codes).toContain('TRANSIT_ACTIVATES_DSC_HIDDEN');
    assertCausalReportAndBreakdown(body);

    // TC-08: Repeated call hits cache and repeated core/HIT calls are byte-identical
    const res2 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload
    });
    expect(res2.statusCode).toBe(200);
    assertStandardHeaders(res2.headers, 'HIT');
    expect(res2.json()).toEqual(body);

    const res3 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload
    });
    expect(res3.statusCode).toBe(200);
    assertStandardHeaders(res3.headers, 'HIT');
    expect(res3.body).toBe(res2.body);

    const natal1 = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: payload.birthProfile
    });
    const natal2 = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: payload.birthProfile
    });
    expect(natal1.statusCode).toBe(200);
    expect(natal2.body).toBe(natal1.body);
  });

  it('TC-06 & TC-07: VoC Moon (2026-03-05 vs 2026-03-06) and Pythagorean Master Numbers (11, 22, 33) + Vietnamese Names', async () => {
    const skyMar5 = await app.inject({ method: 'GET', url: '/api/v1/sky/2026-03-05' });
    expect(skyMar5.statusCode).toBe(200);
    assertStandardHeaders(skyMar5.headers, 'HIT');
    expect(skyMar5.json<{ isMoonVocAtNoon: boolean }>().isMoonVocAtNoon).toBe(false);

    const skyMar6 = await app.inject({ method: 'GET', url: '/api/v1/sky/2026-03-06' });
    expect(skyMar6.statusCode).toBe(200);
    expect(skyMar6.json<{ isMoonVocAtNoon: boolean }>().isMoonVocAtNoon).toBe(true);

    const recMar6 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        targetDate: '2026-03-06',
        intent: 'SIGN_CONTRACT',
        birthProfile: {
          birthDate: '1992-07-29',
          birthTime: '08:30:00',
          timezoneOffsetMinutes: 420,
          latitude: 21.0285,
          longitude: 105.8542
        }
      }
    });
    expect(recMar6.statusCode).toBe(200);
    const mar6Body = recMar6.json<{
      skySummary: { isMoonVocAtNoon: boolean };
      explanations: Array<{ code: string }>;
    }>();
    expect(mar6Body.skySummary.isMoonVocAtNoon).toBe(true);
    expect(mar6Body.explanations.map((e) => e.code)).toContain('MOON_VOID_OF_COURSE');

    // TC-07: Master numbers 11, 22, 33 & Vietnamese names
    const n11 = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: { birthDate: '1991-02-07', fullName: 'Nguyễn Minh Anh' }
    });
    expect(n11.statusCode).toBe(200);
    expect(n11.json<{ numerology: unknown }>().numerology).toMatchObject({
      lifePathNumber: 11,
      normalizedFullName: 'NGUYEN MINH ANH',
      expressionNumber: 9,
      soulUrgeNumber: 9
    });

    const n22 = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: { birthDate: '1988-09-05', fullName: 'Lê Hoàng Vy' }
    });
    expect(n22.statusCode).toBe(200);
    expect(n22.json<{ numerology: unknown }>().numerology).toMatchObject({
      lifePathNumber: 22,
      normalizedFullName: 'LE HOANG VY',
      expressionNumber: 1,
      soulUrgeNumber: 1
    });

    const n33 = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: { birthDate: '1993-05-06', fullName: null }
    });
    expect(n33.statusCode).toBe(200);
    expect(n33.json<{ numerology: unknown }>().numerology).toMatchObject({
      lifePathNumber: 33,
      expressionNumber: null,
      soulUrgeNumber: null
    });
  });

  it('Cache behavior: MISS -> HIT -> BYPASS (non-Hanoi observer) without overwriting Hanoi row in daily_sky_ephemeris', async () => {
    const missRes = await app.inject({ method: 'GET', url: '/api/v1/sky/1998-09-12' });
    expect(missRes.statusCode).toBe(200);
    assertStandardHeaders(missRes.headers, 'MISS');

    const hitRes = await app.inject({ method: 'GET', url: '/api/v1/sky/1998-09-12' });
    expect(hitRes.statusCode).toBe(200);
    assertStandardHeaders(hitRes.headers, 'HIT');

    // Non-Hanoi planetary hours -> BYPASS
    const bypassHours = await app.inject({
      method: 'GET',
      url: '/api/v1/planetary-hours/2026-03-05?lat=-33.8688&lon=151.2093&tzOffset=600'
    });
    expect(bypassHours.statusCode).toBe(200);
    assertStandardHeaders(bypassHours.headers, 'BYPASS');
    expect(bypassHours.json<{ dataProvenance: { skySource: string } }>().dataProvenance.skySource).toBe(
      'CORE_COMPUTED'
    );

    // Non-Hanoi daily recommendation -> BYPASS
    const bypassDaily = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        targetDate: '2026-03-05',
        intent: 'GENERAL',
        observerLat: 51.5074,
        observerLon: -0.1278,
        observerTzOffsetMinutes: 0,
        birthProfile: { birthDate: '1992-07-29', birthTime: '08:30:00' }
      }
    });
    expect(bypassDaily.statusCode).toBe(200);
    assertStandardHeaders(bypassDaily.headers, 'BYPASS');
    expect(bypassDaily.json<{ dataProvenance: { skySource: string } }>().dataProvenance.skySource).toBe(
      'CORE_COMPUTED'
    );

    // Non-Hanoi range recommendation -> BYPASS
    const bypassRange = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: {
        startDate: '2026-03-05',
        endDate: '2026-03-07',
        observerLat: 51.5074,
        observerLon: -0.1278,
        observerTzOffsetMinutes: 0,
        birthProfile: { birthDate: '1992-07-29', birthTime: '08:30:00' }
      }
    });
    expect(bypassRange.statusCode).toBe(200);
    assertStandardHeaders(bypassRange.headers, 'BYPASS');

    // Hanoi row in DB must remain untouched
    const hanoiRow = await getDailySkyByDate(conn.db, '2026-03-05');
    expect(hanoiRow?.observer.latitude).toBe(21.0285);
    expect(hanoiRow?.observer.longitude).toBe(105.8542);
    expect(hanoiRow?.sunriseLocal).toBe('06:14:02');
  });

  it('Adversarial validation & error contracts (SPEC.md §2.4: 400, 404, 422)', async () => {
    const validBirth = {
      birthDate: '1992-07-29',
      birthTime: '08:30:00',
      latitude: 21.0285,
      longitude: 105.8542
    };

    // 1. Invalid Gregorian calendar dates -> 400 VALIDATION_ERROR
    for (const badDate of ['2026-02-30', '2025-02-29', '2026-04-31', 'invalid-date']) {
      const skyRes = await app.inject({ method: 'GET', url: `/api/v1/sky/${badDate}` });
      expect(skyRes.statusCode, `GET sky ${badDate}`).toBe(400);
      assertStandardHeaders(skyRes.headers);
      expect(skyRes.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');

      const natalRes = await app.inject({
        method: 'POST',
        url: '/api/v1/natal/analyze',
        payload: { ...validBirth, birthDate: badDate }
      });
      expect(natalRes.statusCode, `POST natal ${badDate}`).toBe(400);
      expect(natalRes.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');
    }

    // 2. Out of supported date range -> 422 OUT_OF_SUPPORTED_DATE_RANGE
    for (const oorDate of ['1899-12-31', '2101-01-01']) {
      const skyRes = await app.inject({ method: 'GET', url: `/api/v1/sky/${oorDate}` });
      expect(skyRes.statusCode, `sky ${oorDate}`).toBe(422);
      expect(skyRes.json<ErrorEnvelope>().error.code).toBe('OUT_OF_SUPPORTED_DATE_RANGE');

      const phRes = await app.inject({ method: 'GET', url: `/api/v1/planetary-hours/${oorDate}` });
      expect(phRes.statusCode, `planetary-hours ${oorDate}`).toBe(422);
      expect(phRes.json<ErrorEnvelope>().error.code).toBe('OUT_OF_SUPPORTED_DATE_RANGE');

      const dailyRes = await app.inject({
        method: 'POST',
        url: '/api/v1/recommendations/daily',
        payload: { targetDate: oorDate, birthProfile: validBirth }
      });
      expect(dailyRes.statusCode, `daily ${oorDate}`).toBe(422);
      expect(dailyRes.json<ErrorEnvelope>().error.code).toBe('OUT_OF_SUPPORTED_DATE_RANGE');
    }

    // 3. Range boundary: 31 days -> 200; 32 days -> 422 RANGE_TOO_LARGE; endDate < startDate -> 400
    const range31 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: { startDate: '2026-03-01', endDate: '2026-03-31', birthProfile: validBirth }
    });
    expect(range31.statusCode).toBe(200);
    expect(range31.json<{ totalDays: number }>().totalDays).toBe(31);

    const range32 = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: { startDate: '2026-03-01', endDate: '2026-04-01', birthProfile: validBirth }
    });
    expect(range32.statusCode).toBe(422);
    expect(range32.json<ErrorEnvelope>().error.code).toBe('RANGE_TOO_LARGE');

    const badOrder = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: { startDate: '2026-03-10', endDate: '2026-03-05', birthProfile: validBirth }
    });
    expect(badOrder.statusCode).toBe(400);
    expect(badOrder.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');

    // 4. Invalid IANA timezone -> 422 INVALID_TIMEZONE
    const badTz = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      payload: { ...validBirth, timezone: 'Invalid/Zone_XYZ' }
    });
    expect(badTz.statusCode).toBe(422);
    expect(badTz.json<ErrorEnvelope>().error.code).toBe('INVALID_TIMEZONE');

    // 5. App 2 |lat| > 66 -> 400 VALIDATION_ERROR across endpoints
    for (const badLat of [66.01, -66.01, 80, -80]) {
      const natalLat = await app.inject({
        method: 'POST',
        url: '/api/v1/natal/analyze',
        payload: { ...validBirth, latitude: badLat }
      });
      expect(natalLat.statusCode, `natal lat=${badLat}`).toBe(400);
      expect(natalLat.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');

      const phLat = await app.inject({
        method: 'GET',
        url: `/api/v1/planetary-hours/2026-03-05?lat=${badLat}`
      });
      expect(phLat.statusCode, `planetary-hours lat=${badLat}`).toBe(400);
      expect(phLat.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');

      const dailyLat = await app.inject({
        method: 'POST',
        url: '/api/v1/recommendations/daily',
        payload: { targetDate: '2026-03-05', observerLat: badLat, birthProfile: validBirth }
      });
      expect(dailyLat.statusCode, `daily observerLat=${badLat}`).toBe(400);
      expect(dailyLat.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');
    }

    // 6. XOR violation: both present or both absent -> 400 VALIDATION_ERROR
    const bothAbsent = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: { targetDate: '2026-03-05' }
    });
    expect(bothAbsent.statusCode).toBe(400);
    expect(bothAbsent.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');

    const bothPresent = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: {
        targetDate: '2026-03-05',
        profileId: '550e8400-e29b-41d4-a716-446655440000',
        birthProfile: validBirth
      }
    });
    expect(bothPresent.statusCode).toBe(400);
    expect(bothPresent.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');

    // 7. Unknown profileId -> 404 PROFILE_NOT_FOUND
    const unknownId = '550e8400-e29b-41d4-a716-446655440000';
    for (const req of [
      { method: 'GET' as const, url: `/api/v1/profiles/${unknownId}` },
      { method: 'PATCH' as const, url: `/api/v1/profiles/${unknownId}`, payload: { fullName: 'X' } },
      { method: 'DELETE' as const, url: `/api/v1/profiles/${unknownId}` },
      {
        method: 'POST' as const,
        url: '/api/v1/recommendations/daily',
        payload: { targetDate: '2026-03-05', profileId: unknownId }
      },
      {
        method: 'POST' as const,
        url: '/api/v1/recommendations/range',
        payload: { startDate: '2026-03-05', endDate: '2026-03-07', profileId: unknownId }
      }
    ]) {
      const r = await app.inject(req);
      expect(r.statusCode, `${req.method} ${req.url}`).toBe(404);
      expect(r.json<ErrorEnvelope>().error.code).toBe('PROFILE_NOT_FOUND');
    }

    // 8. Malformed JSON & invalid UUID -> 400 VALIDATION_ERROR
    const malformed = await app.inject({
      method: 'POST',
      url: '/api/v1/natal/analyze',
      headers: { 'content-type': 'application/json' },
      payload: '{bad json'
    });
    expect(malformed.statusCode).toBe(400);
    expect(malformed.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');

    const badUuid = await app.inject({ method: 'GET', url: '/api/v1/profiles/not-a-uuid' });
    expect(badUuid.statusCode).toBe(400);
    expect(badUuid.json<ErrorEnvelope>().error.code).toBe('VALIDATION_ERROR');
  });

  it('Production readiness (< 10 users): persistent profile -> list/paginate -> daily -> range -> patch null -> recompute -> delete lifecycle', async () => {
    const groupRef = 'small-team-alpha';
    const createdIds: string[] = [];

    for (const p of [
      {
        externalUserRef: groupRef,
        fullName: 'Nguyễn Minh Anh',
        birthDate: '1992-07-29',
        birthTime: '08:30:00',
        timezone: 'Asia/Ho_Chi_Minh',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      },
      {
        externalUserRef: groupRef,
        fullName: 'Lê Hoàng Vy',
        birthDate: '1988-09-05',
        birthTime: null
      },
      {
        externalUserRef: 'other-team',
        fullName: null,
        birthDate: '1993-05-06',
        birthTime: null
      }
    ]) {
      const createRes = await app.inject({ method: 'POST', url: '/api/v1/profiles', payload: p });
      expect(createRes.statusCode).toBe(201);
      assertStandardHeaders(createRes.headers, 'BYPASS');
      createdIds.push(createRes.json<{ id: string }>().id);
    }

    const primaryId = createdIds[0]!;

    // Pagination + filter
    const page1 = await app.inject({
      method: 'GET',
      url: `/api/v1/profiles?externalUserRef=${groupRef}&limit=1&offset=0`
    });
    expect(page1.statusCode).toBe(200);
    const p1Body = page1.json<{ items: Array<{ id: string }>; total: number; limit: number; offset: number }>();
    expect(p1Body).toMatchObject({ total: 2, limit: 1, offset: 0 });
    expect(p1Body.items).toHaveLength(1);

    const page2 = await app.inject({
      method: 'GET',
      url: `/api/v1/profiles?externalUserRef=${groupRef}&limit=1&offset=1`
    });
    expect(page2.statusCode).toBe(200);
    const p2Body = page2.json<{ items: Array<{ id: string }> }>();
    expect(p2Body.items).toHaveLength(1);
    expect(p2Body.items[0]?.id).not.toBe(p1Body.items[0]?.id);

    // Daily + Range with saved profileId
    const dailyBefore = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: { targetDate: '2026-03-05', intent: 'SIGN_CONTRACT', profileId: primaryId }
    });
    expect(dailyBefore.statusCode).toBe(200);
    expect(
      dailyBefore.json<{ natalSummary: { astrologyConfidence: string; numerology: { expressionNumber: number | null } } }>()
        .natalSummary
    ).toMatchObject({
      astrologyConfidence: 'FULL_NATAL_CHART',
      numerology: { expressionNumber: 9 }
    });

    const rangeRes = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/range',
      payload: {
        startDate: '2026-03-05',
        endDate: '2026-03-07',
        intent: 'SIGN_CONTRACT',
        profileId: primaryId
      }
    });
    expect(rangeRes.statusCode).toBe(200);
    expect(rangeRes.json<{ totalDays: number; items: unknown[] }>().totalDays).toBe(3);
    expect(rangeRes.json<{ items: unknown[] }>().items).toHaveLength(3);

    // PATCH with explicit null clearing + recompute
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${primaryId}`,
      payload: {
        birthTime: null,
        fullName: null,
        latitude: null,
        longitude: null
      }
    });
    expect(patchRes.statusCode).toBe(200);
    const patched = patchRes.json<{
      birthTime: string | null;
      fullName: string | null;
      latitude: number | null;
      longitude: number | null;
      astrologyConfidence: string;
      ascendantSignCode: string | null;
      numerologyProfileJson: { expressionNumber: number | null };
    }>();
    expect(patched.birthTime).toBeNull();
    expect(patched.fullName).toBeNull();
    expect(patched.latitude).toBeNull();
    expect(patched.longitude).toBeNull();
    expect(patched.astrologyConfidence).toBe('PARTIAL_NO_BIRTH_TIME');
    expect(patched.ascendantSignCode).toBeNull();
    expect(patched.numerologyProfileJson.expressionNumber).toBeNull();

    // Recompute daily reflects cleared fields
    const dailyAfter = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: { targetDate: '2026-03-05', intent: 'SIGN_CONTRACT', profileId: primaryId }
    });
    expect(dailyAfter.statusCode).toBe(200);
    expect(
      dailyAfter.json<{ natalSummary: { astrologyConfidence: string; numerology: { expressionNumber: number | null } } }>()
        .natalSummary
    ).toMatchObject({
      astrologyConfidence: 'PARTIAL_NO_BIRTH_TIME',
      numerology: { expressionNumber: null }
    });

    // Delete -> 204, subsequent GET / recommendation -> 404
    const delRes = await app.inject({ method: 'DELETE', url: `/api/v1/profiles/${primaryId}` });
    expect(delRes.statusCode).toBe(204);

    const delAgain = await app.inject({ method: 'DELETE', url: `/api/v1/profiles/${primaryId}` });
    expect(delAgain.statusCode).toBe(404);
    expect(delAgain.json<ErrorEnvelope>().error.code).toBe('PROFILE_NOT_FOUND');

    const recAfterDel = await app.inject({
      method: 'POST',
      url: '/api/v1/recommendations/daily',
      payload: { targetDate: '2026-03-05', intent: 'SIGN_CONTRACT', profileId: primaryId }
    });
    expect(recAfterDel.statusCode).toBe(404);
    expect(recAfterDel.json<ErrorEnvelope>().error.code).toBe('PROFILE_NOT_FOUND');
  });
});
