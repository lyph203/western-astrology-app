import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';

declare const process: { readonly env: Record<string, string | undefined> };
import {
  ALL_WESTERN_RULE_CODES,
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  SUPPORTED_MAX_DATE,
  SUPPORTED_MIN_DATE,
  civilToUtcMs,
  computeDailySkyEphemeris,
  computeMoonVocStatus,
  computeNatalChart,
  computeNumerologyProfile,
  computePlanetPosition,
  computePlanetaryHours,
  computeYearSweepVocWindows,
  evaluateWesternDailyRecommendation,
  renderRuleTemplate,
  type WesternBirthInput,
  type WesternTargetInput
} from '../index.js';

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      deepFreeze(val);
    }
  }
  return obj;
}

describe('Golden Test Vectors (TC-01 .. TC-09)', () => {
  it('TC-01: Vernal Equinox Cusp 2026-03-20 (PISCES vs ARIES exact to the second)', () => {
    const beforeMs = civilToUtcMs(
      { year: 2026, month: 3, day: 20 },
      { hour: 21, minute: 35, second: 36 },
      420
    );
    const afterMs = civilToUtcMs(
      { year: 2026, month: 3, day: 20 },
      { hour: 21, minute: 55, second: 36 },
      420
    );

    const sunBefore = computePlanetPosition('Sun', Astronomy.MakeTime(new Date(beforeMs)));
    const sunAfter = computePlanetPosition('Sun', Astronomy.MakeTime(new Date(afterMs)));

    expect(sunBefore.zodiacSign).toBe('PISCES');
    expect(sunBefore.elonDeg).toBeCloseTo(359.9931, 2);

    expect(sunAfter.zodiacSign).toBe('ARIES');
    expect(sunAfter.elonDeg).toBeCloseTo(0.0069, 2);
  });

  it('TC-02: Full Natal Chart (1992-07-29 08:30:00+07:00 Hanoi) & Hemisphere Symmetry', () => {
    const natal = computeNatalChart({
      birthDate: { year: 1992, month: 7, day: 29 },
      birthTime: { hour: 8, minute: 30, second: 0 },
      timezoneOffsetMinutes: 420,
      latitude: 21.0285,
      longitude: 105.8542
    });

    expect(natal.engineVersion).toBe(ENGINE_VERSION);
    expect(natal.astrologyConfidence).toBe('FULL_NATAL_CHART');
    expect(natal.ascendant?.deg).toBeCloseTo(166.3044, 2);
    expect(natal.ascendant?.sign).toBe('VIRGO');
    expect(natal.descendant?.deg).toBeCloseTo(346.3044, 2);
    expect(natal.descendant?.sign).toBe('PISCES');
    expect(natal.mc?.deg).toBeCloseTo(76.4784, 2);
    expect(natal.mc?.sign).toBe('GEMINI');
    expect(natal.ic?.deg).toBeCloseTo(256.4784, 2);
    expect(natal.ic?.sign).toBe('SAGITTARIUS');
    expect(natal.chartRuler).toBe('Mercury');

    expect(natal.planets.Sun.elonDeg).toBeCloseTo(126.1859, 2);
    expect(natal.planets.Sun.zodiacSign).toBe('LEO');
    expect(natal.planets.Sun.houseNumber).toBe(12);

    expect(natal.planets.Moon.elonDeg).toBeCloseTo(115.5019, 2);
    expect(natal.planets.Moon.zodiacSign).toBe('CANCER');
    expect(natal.planets.Moon.houseNumber).toBe(11);
    expect(natal.planets.Moon.dignity).toBe('DOMICILE');

    expect(natal.planets.Mercury.elonDeg).toBeCloseTo(134.286, 2);
    expect(natal.planets.Mercury.zodiacSign).toBe('LEO');
    expect(natal.planets.Mercury.houseNumber).toBe(12);
    expect(natal.planets.Mercury.isRetrograde).toBe(true);

    expect(natal.planets.Jupiter.elonDeg).toBeCloseTo(164.5746, 2);
    expect(natal.planets.Jupiter.zodiacSign).toBe('VIRGO');
    expect(natal.planets.Jupiter.houseNumber).toBe(1);
    expect(natal.planets.Jupiter.dignity).toBe('DETRIMENT');

    expect(natal.planets.Saturn.elonDeg).toBeCloseTo(315.8317, 2);
    expect(natal.planets.Saturn.zodiacSign).toBe('AQUARIUS');
    expect(natal.planets.Saturn.houseNumber).toBe(6);
    expect(natal.planets.Saturn.dignity).toBe('DOMICILE');
    expect(natal.planets.Saturn.isRetrograde).toBe(true);

    expect(natal.houses?.[0]?.planets).toContain('Jupiter');
    expect(natal.houses?.[11]?.planets).toEqual(
      expect.arrayContaining(['Sun', 'Mercury', 'Venus'])
    );

    // Hemisphere Sunrise ASC / Sunset DSC physical symmetry check on 2026-06-21
    const cities = [
      { lat: 21.0285, lon: 105.8542, tz: 420 },
      { lat: -33.8688, lon: 151.2093, tz: 600 },
      { lat: 51.5074, lon: -0.1278, tz: 60 }
    ];
    for (const c of cities) {
      const hours = computePlanetaryHours(
        { year: 2026, month: 6, day: 21 },
        { latitude: c.lat, longitude: c.lon, tzOffsetMin: c.tz }
      );
      const srDt = new Date(hours.sunriseUtcMs);
      const ssDt = new Date(hours.sunsetUtcMs);

      const natalSr = computeNatalChart({
        birthDate: {
          year: srDt.getUTCFullYear(),
          month: srDt.getUTCMonth() + 1,
          day: srDt.getUTCDate()
        },
        birthTime: {
          hour: srDt.getUTCHours(),
          minute: srDt.getUTCMinutes(),
          second: srDt.getUTCSeconds()
        },
        timezoneOffsetMinutes: 0,
        latitude: c.lat,
        longitude: c.lon
      });
      const ascDiff = Math.abs(
        ((natalSr.ascendant!.deg - natalSr.planets.Sun.elonDeg + 540) % 360) - 180
      );
      expect(ascDiff).toBeLessThan(2.0);

      const natalSs = computeNatalChart({
        birthDate: {
          year: ssDt.getUTCFullYear(),
          month: ssDt.getUTCMonth() + 1,
          day: ssDt.getUTCDate()
        },
        birthTime: {
          hour: ssDt.getUTCHours(),
          minute: ssDt.getUTCMinutes(),
          second: ssDt.getUTCSeconds()
        },
        timezoneOffsetMinutes: 0,
        latitude: c.lat,
        longitude: c.lon
      });
      const dscDiff = Math.abs(
        ((natalSs.descendant!.deg - natalSs.planets.Sun.elonDeg + 540) % 360) - 180
      );
      expect(dscDiff).toBeLessThan(2.0);
    }
  });

  it('TC-03: Partial Fallback when birthTime or coords are null (no Sunrise Chart)', () => {
    const res = evaluateWesternDailyRecommendation(
      {
        birthDate: { year: 1992, month: 7, day: 29 },
        birthTime: null,
        latitude: null,
        longitude: null,
        timezoneOffsetMinutes: 420
      },
      {
        targetDate: { year: 2026, month: 3, day: 5 },
        intent: 'GENERAL'
      }
    );

    expect(res.natalSummary.astrologyConfidence).toBe('PARTIAL_NO_BIRTH_TIME');
    expect(res.natalSummary.ascendant).toBeNull();
    expect(res.natalSummary.descendant).toBeNull();
    expect(res.natalSummary.mc).toBeNull();
    expect(res.natalSummary.ic).toBeNull();
    expect(res.natalSummary.sunSign).toBe('LEO');
    expect(res.natalSummary.chartRuler).toBe('Sun');
    expect(res.natalSummary.visibleVsHiddenProfile.mode).toBe('SUN_MOON_POLARITY_FALLBACK');
    expect(res.recommendation.compatibilityScore).not.toBeNaN();

    const codes = res.explanations.map((e) => e.code);
    expect(codes).toContain('MISSING_BIRTH_TIME_FALLBACK');
    expect(codes).toContain('VISIBLE_HIDDEN_FALLBACK_NO_ANGLES');
  });

  it('TC-04: 24 Unequal Chaldean Planetary Hours (2026-03-05 & 2026-12-14 Hanoi)', () => {
    const mar5 = computePlanetaryHours({ year: 2026, month: 3, day: 5 }, DEFAULT_OBSERVER);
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

    const dec14 = computePlanetaryHours({ year: 2026, month: 12, day: 14 }, DEFAULT_OBSERVER);
    expect(dec14.planetaryDayRuler).toBe('Moon');
    expect(dec14.sunriseLocal).toBe('06:24:57');
    expect(dec14.sunsetLocal).toBe('17:17:09');
    expect(dec14.dayHourMinutes).toBeCloseTo(54.35, 1);
    expect(dec14.nightHourMinutes).toBeCloseTo(65.7, 1);
    expect(dec14.slots[0]?.ruler).toBe('Moon');
    expect(dec14.slots[12]?.ruler).toBe('Venus');
    expect(dec14.slots[23]?.ruler).toBe('Jupiter');
  });

  it('TC-05: Hard Personal Aspects + Mercury Retrograde triggers Counter-Balancing', () => {
    const res = evaluateWesternDailyRecommendation(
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

    expect(res.skySummary.retrogradePlanets).toContain('Mercury');
    expect(res.counterBalance.activated).toBe(true);
    expect(res.counterBalance.balancingElement).toBe('EARTH');
    expect(res.recommendation.primaryElement).toBe('EARTH');
    expect(res.recommendation.avoidElements).toContain('AIR');

    const goldenRulers = res.recommendation.planetaryHours.goldenHours.map((h) => h.ruler);
    expect(goldenRulers).not.toContain('Mercury');
    expect(res.recommendation.planetaryHours.goldenHours[0]?.ruler).toBe('Saturn');
    expect(res.recommendation.planetaryHours.goldenHours[0]?.score).toBe(72);

    const cautionNums = res.recommendation.planetaryHours.cautionHours.map((h) => h.hourNumber);
    expect(cautionNums).toEqual(expect.arrayContaining([5, 12]));

    const codes = res.explanations.map((e) => e.code);
    expect(codes).toContain('RETROGRADE_CAUTION');
    expect(codes).toContain('COUNTER_BALANCE_ACTIVATED');
    expect(codes).toContain('TRANSIT_ACTIVATES_DSC_HIDDEN');
  });

  it('TC-06: Void-of-Course (VoC) Moon Detection & Year-Sweep consistency', () => {
    const mar5Noon = civilToUtcMs(
      { year: 2026, month: 3, day: 5 },
      { hour: 12, minute: 0, second: 0 },
      420
    );
    const vocMar5 = computeMoonVocStatus(mar5Noon, 420);
    expect(vocMar5.isVoc).toBe(false);
    expect(vocMar5.sign).toBe('LIBRA');
    expect(vocMar5.nextAspect?.planet).toBe('Jupiter');
    expect(vocMar5.nextAspect?.aspectType).toBe('SQUARE');

    const mar6Noon = civilToUtcMs(
      { year: 2026, month: 3, day: 6 },
      { hour: 12, minute: 0, second: 0 },
      420
    );
    const vocMar6 = computeMoonVocStatus(mar6Noon, 420);
    expect(vocMar6.isVoc).toBe(true);
    expect(vocMar6.sign).toBe('LIBRA');
    expect(vocMar6.nextSign).toBe('SCORPIO');

    const recMar6 = evaluateWesternDailyRecommendation(
      {
        birthDate: { year: 1992, month: 7, day: 29 },
        birthTime: { hour: 8, minute: 30, second: 0 },
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      },
      {
        targetDate: { year: 2026, month: 3, day: 6 },
        intent: 'SIGN_CONTRACT'
      }
    );
    expect(recMar6.skySummary.isMoonVocAtNoon).toBe(true);
    expect(recMar6.explanations.map((e) => e.code)).toContain('MOON_VOID_OF_COURSE');

    // Year-Sweep VoC batch generator matches single-day sky ephemeris
    const yearSweep = computeYearSweepVocWindows(2026, 420);
    const skySingle = computeDailySkyEphemeris({ year: 2026, month: 3, day: 6 }, DEFAULT_OBSERVER);
    const skySweep = computeDailySkyEphemeris(
      { year: 2026, month: 3, day: 6 },
      DEFAULT_OBSERVER,
      yearSweep['2026-03-06']
    );
    expect(skySingle.isMoonVocAtNoon).toBe(true);
    expect(skySweep.isMoonVocAtNoon).toBe(true);
    expect(skySweep.moonVocWindows).toEqual(skySingle.moonVocWindows);
  });

  it('TC-07: Pythagorean Numerology, Master Numbers (11, 22, 33) & Vietnamese Name Normalization', () => {
    const master11 = computeNumerologyProfile(
      { year: 1991, month: 2, day: 7 },
      { year: 2026, month: 3, day: 5 },
      'Nguyễn Minh Anh'
    );
    expect(master11.lifePathNumber).toBe(11);
    expect(master11.normalizedFullName).toBe('NGUYEN MINH ANH');
    expect(master11.expressionNumber).toBe(9);
    expect(master11.soulUrgeNumber).toBe(9);

    const master22 = computeNumerologyProfile(
      { year: 1988, month: 9, day: 5 },
      { year: 2026, month: 3, day: 5 },
      'Lê Hoàng Vy'
    );
    expect(master22.lifePathNumber).toBe(22);
    expect(master22.normalizedFullName).toBe('LE HOANG VY');
    expect(master22.expressionNumber).toBe(1);
    expect(master22.soulUrgeNumber).toBe(1);

    const master33 = computeNumerologyProfile(
      { year: 1993, month: 5, day: 6 },
      { year: 2026, month: 3, day: 5 },
      null
    );
    expect(master33.lifePathNumber).toBe(33);
    expect(master33.expressionNumber).toBeNull();
    expect(master33.soulUrgeNumber).toBeNull();

    const recNullName = evaluateWesternDailyRecommendation(
      {
        birthDate: { year: 1993, month: 5, day: 6 },
        birthTime: null,
        fullName: null,
        timezoneOffsetMinutes: 420
      },
      {
        targetDate: { year: 2026, month: 3, day: 5 },
        intent: 'GENERAL'
      }
    );
    expect(recNullName.explanations.map((e) => e.code)).toContain('FULL_NAME_NUMEROLOGY_SKIPPED');
  });

  it('TC-08: Byte-identical Determinism across 100 runs & 3 TZs with frozen input', () => {
    const birthInput: WesternBirthInput = deepFreeze({
      birthDate: { year: 1992, month: 7, day: 29 },
      birthTime: { hour: 8, minute: 30, second: 0 },
      fullName: 'Nguyễn Minh Anh',
      timezoneOffsetMinutes: 420,
      latitude: 21.0285,
      longitude: 105.8542
    });
    const targetInput: WesternTargetInput = deepFreeze({
      targetDate: { year: 2026, month: 3, day: 5 },
      intent: 'SIGN_CONTRACT'
    });

    const originalTz = process.env.TZ;
    const snapshots = new Set<string>();
    try {
      for (const tz of ['UTC', 'America/New_York', 'Asia/Ho_Chi_Minh']) {
        process.env.TZ = tz;
        for (let i = 0; i < 34; i += 1) {
          const out = evaluateWesternDailyRecommendation(birthInput, targetInput);
          snapshots.add(JSON.stringify(out));
        }
      }
    } finally {
      if (originalTz === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = originalTz;
      }
    }

    expect(snapshots.size).toBe(1);
    expect(SUPPORTED_MIN_DATE).toBe('1900-01-01');
    expect(SUPPORTED_MAX_DATE).toBe('2100-12-31');
  });

  it('TC-09: CausalReport 7 fields, ScoreBreakdown arithmetic invariant & all 21 RuleCodes', () => {
    const res = evaluateWesternDailyRecommendation(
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

    const reportFields = Object.values(res.causalReport);
    expect(reportFields).toHaveLength(7);
    for (const txt of reportFields) {
      expect(txt.trim().length).toBeGreaterThan(20);
      expect(txt).not.toMatch(/\{[a-zA-Z0-9_]+\}/);
      expect(txt).not.toContain('undefined');
      expect(txt).not.toContain('NaN');
    }

    const sb = res.recommendation.scoreBreakdown;
    expect(
      sb.baseScore +
        sb.planetaryDayDelta +
        sb.transitsAspectsDelta +
        sb.retrogradeVocDelta +
        sb.elementalDelta +
        sb.numerologyDelta
    ).toBe(sb.rawTotal);
    expect(Math.max(0, Math.min(100, Math.round(sb.rawTotal)))).toBe(sb.clampedScore);
    expect(sb.clampedScore).toBe(res.recommendation.compatibilityScore);

    expect(ALL_WESTERN_RULE_CODES).toHaveLength(21);
    for (const code of ALL_WESTERN_RULE_CODES) {
      const rendered = renderRuleTemplate(code, 'TRANSITS', 'NEUTRAL', 0, {
        chartRuler: 'Mercury',
        sunSign: 'Sư Tử',
        moonSign: 'Cự Giải',
        oppositeSunSign: 'Bảo Bình',
        natalRulerSign: 'Sư Tử',
        dignityLabel: 'Bình hòa',
        dayRuler: 'Sao Mộc',
        intentVi: 'Ký kết hợp đồng',
        skySign: 'Cự Giải',
        sunriseLocal: '06:14:02',
        sunsetLocal: '18:02:25',
        goldenHoursText: '12:08:11–13:07:13',
        goldenRulersText: 'Sao Thổ',
        transitBody: 'Mars',
        transitSign: 'Song Ngư',
        aspectNameVi: 'Vuông góc',
        orbDeg: 0.52,
        motionState: 'APPLYING',
        natalTarget: 'Mars',
        dscSign: 'PISCES',
        houseLabel: 'Nhà 7',
        hiddenTraitVi: 'nhạy cảm',
        mcSign: 'GEMINI',
        planetNameVi: 'Sao Thủy',
        dailySpeedDeg: -0.9046,
        vocSign: 'Thiên Bình',
        nextSign: 'Hổ Cáp',
        ingressLocal: '11:10:00',
        vocAdvice: 'tránh ký kết',
        triggerSummary: 'Sao Thủy nghịch hành',
        balancingElementVi: 'Đất',
        deficitElementVi: 'Đất',
        ratioPct: 12,
        excessElementVi: 'Lửa',
        counterElementVi: 'Nước',
        personalDayNumber: 9,
        lifePathNumber: 3,
        masterNumber: 11,
        primaryElementVi: 'Đất',
        counterBalanceState: 'đã kích hoạt',
        lighting: '3500K',
        materials: 'Gốm sứ',
        impactScore: 5
      });
      expect(rendered.messageVi).not.toMatch(/\{[a-zA-Z0-9_]+\}/);
      expect(rendered.messageVi.length).toBeGreaterThan(10);
    }
  });
});
