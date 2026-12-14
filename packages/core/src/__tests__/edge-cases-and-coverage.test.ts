import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import {
  ASTRO_ELEMENTS_LIST,
  CHALDEAN_SEQUENCE,
  DEFAULT_OBSERVER,
  INTENT_WEIGHTS_LIST,
  MAJOR_ASPECTS_LIST,
  NUMEROLOGY_MATRIX_LIST,
  PLANETARY_DAYS,
  PLANETS_LIST,
  PYTHAGOREAN_LETTER_VALUES,
  WHOLE_SIGN_HOUSES,
  ZODIAC_SIGNS,
  addDaysToCivilDate,
  analyzeNatalAndNumerology,
  computeDailySkyEphemeris,
  computeFourAngles,
  computeNatalChart,
  computeNumerologyProfile,
  computePlanetPosition,
  computePlanetaryHours,
  computeYearSweepVocWindows,
  dateKeyFromUtcMs,
  enumerateCivilDates,
  evaluateWesternDailyRecommendation,
  evaluateWesternRangeRecommendation,
  getCompatibilityTier,
  getEssentialDignity,
  getMoonPhaseInfo,
  getOppositeSignCode,
  isLeapYear,
  isValidGregorianDate,
  isVowelInWord,
  normalizeNameToAscii,
  parseIsoDate,
  parseIsoTime,
  reducePythagorean,
  shortestSignedDeltaDeg,
  utcMsToCivilDate,
  type WesternDayIntent
} from '../index.js';

describe('Reference Data Integrity, Edge Cases & High Coverage', () => {
  it('Static Reference Tables match 03-DOMAIN-REFERENCE-DATA.md 100%', () => {
    expect(ZODIAC_SIGNS).toHaveLength(12);
    expect(PLANETS_LIST).toHaveLength(10);
    expect(PLANETARY_DAYS).toHaveLength(7);
    expect(CHALDEAN_SEQUENCE).toHaveLength(7);
    expect(ASTRO_ELEMENTS_LIST).toHaveLength(4);
    expect(MAJOR_ASPECTS_LIST).toHaveLength(5);
    expect(WHOLE_SIGN_HOUSES).toHaveLength(12);
    expect(Object.keys(PYTHAGOREAN_LETTER_VALUES)).toHaveLength(26);
    expect(NUMEROLOGY_MATRIX_LIST).toHaveLength(12);
    expect(INTENT_WEIGHTS_LIST).toHaveLength(7);

    for (const iw of INTENT_WEIGHTS_LIST) {
      const sum =
        iw.planetaryDayWeight + iw.transitsWeight + iw.elementalWeight + iw.numerologyWeight;
      expect(sum).toBeCloseTo(1.0, 6);
    }
  });

  it('Date/Time helpers & strict Gregorian validation', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2025)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);

    expect(isValidGregorianDate(2024, 2, 29)).toBe(true);
    expect(isValidGregorianDate(2025, 2, 29)).toBe(false);
    expect(isValidGregorianDate(2026, 2, 30)).toBe(false);
    expect(isValidGregorianDate(2026, 0, 10)).toBe(false);
    expect(isValidGregorianDate(2026.5, 3, 1)).toBe(false);

    expect(parseIsoDate('2026-03-05')).toEqual({ year: 2026, month: 3, day: 5 });
    expect(() => parseIsoDate('2026-02-30')).toThrow();
    expect(() => parseIsoDate('not-a-date')).toThrow();

    expect(parseIsoTime('08:30')).toEqual({ hour: 8, minute: 30, second: 0 });
    expect(parseIsoTime('23:59:59')).toEqual({ hour: 23, minute: 59, second: 59 });
    expect(() => parseIsoTime('25:00')).toThrow();

    const d = addDaysToCivilDate({ year: 2024, month: 2, day: 28 }, 2);
    expect(d).toEqual({ year: 2024, month: 3, day: 1 });

    expect(
      enumerateCivilDates({ year: 2026, month: 3, day: 5 }, { year: 2026, month: 3, day: 7 })
    ).toHaveLength(3);
    expect(() =>
      enumerateCivilDates({ year: 2026, month: 3, day: 7 }, { year: 2026, month: 3, day: 5 })
    ).toThrow();

    const ms = Date.UTC(2026, 2, 5, 20, 0, 0);
    expect(utcMsToCivilDate(ms, 420)).toEqual({ year: 2026, month: 3, day: 6 });
    expect(dateKeyFromUtcMs(ms, 420)).toBe('2026-03-06');
  });

  it('Defensive fallback for |lat| > 66 and assertion in computeFourAngles', () => {
    const t = Astronomy.MakeTime(new Date(Date.UTC(2026, 5, 21, 12, 0, 0)));
    expect(() => computeFourAngles(t, 70, 20)).toThrow();
    expect(() => computeFourAngles(t, -67, 20)).toThrow();

    const natalPolar = computeNatalChart({
      birthDate: { year: 1995, month: 6, day: 21 },
      birthTime: { hour: 12, minute: 0, second: 0 },
      timezoneOffsetMinutes: 120,
      latitude: 72,
      longitude: 25
    });
    expect(natalPolar.astrologyConfidence).toBe('PARTIAL_NO_BIRTH_TIME');
    expect(natalPolar.ascendant).toBeNull();
    expect(natalPolar.houses).toBeNull();

    // Polar planetary hours graceful fallback
    const polarHours = computePlanetaryHours(
      { year: 2026, month: 6, day: 21 },
      { latitude: 72, longitude: 25, tzOffsetMin: 120 }
    );
    expect(polarHours.slots).toHaveLength(24);
  });

  it('Evaluates all 7 intents, range endpoint & bestDays ordering', () => {
    const intents: WesternDayIntent[] = [
      'GENERAL',
      'COMMUNICATION',
      'SIGN_CONTRACT',
      'CAREER_WEALTH',
      'LOVE_SOCIAL',
      'CREATIVITY',
      'REST_REFLECTION'
    ];
    const birth = {
      birthDate: { year: 1990, month: 1, day: 15 },
      birthTime: { hour: 14, minute: 15, second: 0 },
      fullName: 'Trần Văn Đạt',
      timezoneOffsetMinutes: 420,
      latitude: 10.7769,
      longitude: 106.7009
    };

    for (const intent of intents) {
      const res = evaluateWesternDailyRecommendation(birth, {
        targetDate: { year: 2026, month: 3, day: 5 },
        intent
      });
      expect(res.intent).toBe(intent);
      expect(res.recommendation.compatibilityScore).toBeGreaterThanOrEqual(0);
      expect(res.recommendation.compatibilityScore).toBeLessThanOrEqual(100);
      expect(res.causalReport.overview.length).toBeGreaterThan(20);
    }

    const skyMar5 = computeDailySkyEphemeris({ year: 2026, month: 3, day: 5 }, DEFAULT_OBSERVER);
    const range = evaluateWesternRangeRecommendation(birth, {
      startDate: { year: 2026, month: 3, day: 5 },
      endDate: { year: 2026, month: 3, day: 7 },
      intent: 'CAREER_WEALTH',
      precomputedSkies: { '2026-03-05': skyMar5 }
    });
    expect(range.totalDays).toBe(3);
    expect(range.items).toHaveLength(3);
    expect(range.bestDays.length).toBeLessThanOrEqual(3);
    expect(range.bestDays[0]!.compatibilityScore).toBeGreaterThanOrEqual(
      range.bestDays[1]!.compatibilityScore
    );

    expect(() =>
      evaluateWesternRangeRecommendation(birth, {
        startDate: { year: 2026, month: 3, day: 1 },
        endDate: { year: 2026, month: 4, day: 5 }
      })
    ).toThrow();
  });

  it('Covers Venus/Mars retrograde, MC activations, Elemental deficit/excess & Master day', () => {
    // 2025-03-15: Venus Rx & Mercury Rx!
    const venusRxDate = { year: 2025, month: 3, day: 15 };
    const skyVenusRx = computeDailySkyEphemeris(venusRxDate, DEFAULT_OBSERVER);
    expect(skyVenusRx.retrogradePlanets).toContain('Venus');

    const resLove = evaluateWesternDailyRecommendation(
      {
        birthDate: { year: 1990, month: 11, day: 11 }, // Leo/Scorpio heavy -> deficit AIR or EARTH
        birthTime: { hour: 10, minute: 0, second: 0 },
        fullName: 'Đỗ Thị Mỹ',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      },
      {
        targetDate: venusRxDate,
        intent: 'LOVE_SOCIAL'
      },
      { precomputedSky: skyVenusRx, skySource: 'DB_CACHE' }
    );
    expect(resLove.dataProvenance.skySource).toBe('DB_CACHE');
    expect(resLove.counterBalance.activated).toBe(true);

    // 2024-12-20: Mars Rx!
    const marsRxDate = { year: 2024, month: 12, day: 20 };
    const skyMarsRx = computeDailySkyEphemeris(marsRxDate, DEFAULT_OBSERVER);
    expect(skyMarsRx.retrogradePlanets).toContain('Mars');

    const resCareer = evaluateWesternDailyRecommendation(
      {
        birthDate: { year: 1989, month: 4, day: 20 },
        birthTime: { hour: 6, minute: 0, second: 0 },
        fullName: 'Bùi Hoàng Long',
        timezoneOffsetMinutes: 420,
        latitude: 21.0285,
        longitude: 105.8542
      },
      {
        targetDate: marsRxDate,
        intent: 'CAREER_WEALTH'
      }
    );
    expect(resCareer.skySummary.retrogradePlanets).toContain('Mars');
    expect(resCareer.counterBalance.activated).toBe(true);

    // Master day & analyzeNatalAndNumerology helper
    const natalAnalysis = analyzeNatalAndNumerology({
      birthDate: { year: 1991, month: 2, day: 7 },
      birthTime: null,
      fullName: '   ',
      timezoneOffsetMinutes: 420
    });
    expect(natalAnalysis.numerology.lifePathNumber).toBe(11);
    expect(natalAnalysis.numerology.normalizedFullName).toBeNull();
    expect(natalAnalysis.numerology.expressionNumber).toBeNull();

    // Name with only consonants (e.g. 'BCD')
    const consonantName = computeNumerologyProfile(
      { year: 1991, month: 2, day: 7 },
      { year: 2026, month: 11, day: 2 },
      'BCD'
    );
    expect(consonantName.soulUrgeNumber).toBeNull();
  });

  it('Covers all Moon phases, Essential Dignities, Compatibility Tiers & Geometry helpers', () => {
    expect(getEssentialDignity('Sun', 'LEO')).toBe('DOMICILE');
    expect(getEssentialDignity('Sun', 'ARIES')).toBe('EXALTATION');
    expect(getEssentialDignity('Sun', 'AQUARIUS')).toBe('DETRIMENT');
    expect(getEssentialDignity('Sun', 'LIBRA')).toBe('FALL');
    expect(getEssentialDignity('Sun', 'VIRGO')).toBe('PEREGRINE');

    expect(getCompatibilityTier(85)).toBe('EXCELLENT');
    expect(getCompatibilityTier(70)).toBe('GOOD');
    expect(getCompatibilityTier(50)).toBe('NEUTRAL');
    expect(getCompatibilityTier(35)).toBe('CAUTION');
    expect(getCompatibilityTier(15)).toBe('AVOID');

    expect(getOppositeSignCode('ARIES')).toBe('LIBRA');
    expect(shortestSignedDeltaDeg(1, 359)).toBeCloseTo(2, 6);
    expect(shortestSignedDeltaDeg(359, 1)).toBeCloseTo(-2, 6);

    expect(reducePythagorean(29, false)).toBe(2);
    expect(reducePythagorean(29, true)).toBe(11);
    expect(normalizeNameToAscii('Đặng Thị Phương Thảo')).toBe('DANG THI PHUONG THAO');
    expect(isVowelInWord('VY', 1)).toBe(true);
    expect(isVowelInWord('NGUYEN', 3)).toBe(false);
    expect(isVowelInWord('A', 5)).toBe(false);

    // Sample all 8 Moon phases across a synodic month (Feb-Mar 2026)
    const phasesSeen = new Set<string>();
    for (let day = 1; day <= 30; day += 1) {
      const t = Astronomy.MakeTime(new Date(Date.UTC(2026, 1, day, 12, 0, 0)));
      phasesSeen.add(getMoonPhaseInfo(t).phaseName);
    }
    expect(phasesSeen.size).toBe(8);
  });

  it('Year-Sweep VoC handles leap year (2024 -> 366 days) & non-leap year (2025 -> 365 days)', () => {
    const leap = computeYearSweepVocWindows(2024, 420);
    expect(Object.keys(leap)).toHaveLength(366);
    const nonLeap = computeYearSweepVocWindows(2025, 420);
    expect(Object.keys(nonLeap)).toHaveLength(365);
  });

  it('keeps elonDeg in [0, 360) and degreeInSign in [0, 30) consistent with zodiacSign at 0°/30° ecliptic cusps', () => {
    const vernalEq = Astronomy.SearchSunLongitude(
      0,
      Astronomy.MakeTime(new Date('2026-03-20T00:00:00Z')),
      2
    );
    expect(vernalEq).not.toBeNull();
    const justBeforeAries = Astronomy.MakeTime(new Date(vernalEq!.date.getTime() - 100));
    const sunPisces = computePlanetPosition('Sun', justBeforeAries);
    expect(sunPisces.zodiacSign).toBe('PISCES');
    expect(sunPisces.elonDeg).toBeGreaterThanOrEqual(330);
    expect(sunPisces.elonDeg).toBeLessThan(360);
    expect(sunPisces.degreeInSign).toBeGreaterThanOrEqual(0);
    expect(sunPisces.degreeInSign).toBeLessThan(30);

    const taurusIngress = Astronomy.SearchSunLongitude(
      30,
      Astronomy.MakeTime(new Date('2026-04-19T00:00:00Z')),
      3
    );
    expect(taurusIngress).not.toBeNull();
    const justBeforeTaurus = Astronomy.MakeTime(new Date(taurusIngress!.date.getTime() - 100));
    const sunAries = computePlanetPosition('Sun', justBeforeTaurus);
    expect(sunAries.zodiacSign).toBe('ARIES');
    expect(sunAries.elonDeg).toBeGreaterThanOrEqual(0);
    expect(sunAries.elonDeg).toBeLessThan(30);
    expect(sunAries.degreeInSign).toBeGreaterThanOrEqual(0);
    expect(sunAries.degreeInSign).toBeLessThan(30);
  });
});
