import { computeNatalChart } from '../astronomy/ascendant.js';
import { computeDailySkyEphemeris } from '../astronomy/daily-sky.js';
import { PLANETS } from '../data/reference-data.js';
import { computeNumerologyProfile } from '../numerology/pythagorean.js';
import {
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  enumerateCivilDates,
  formatIsoDate
} from '../time/civil-date.js';
import type {
  CivilDate,
  DailySkyEphemeris,
  NatalBaselineAnalysis,
  NatalChartResult,
  NumerologyProfile,
  ObserverLocation,
  WesternBestDaySummary,
  WesternBirthInput,
  WesternDayIntent,
  WesternRangeDayItem,
  WesternRangeRecommendationResult,
  WesternRecommendationResult,
  WesternTargetInput
} from '../types/index.js';
import { buildCausalReport } from './causal-explainer.js';
import { analyzeNatalBaseline } from './natal-baseline.js';
import { synthesizeWesternRecommendation } from './synthesis.js';
import { evaluateDailyTransitsAndResonance } from './transits-resonance.js';

export interface NatalAndNumerologyAnalysis {
  readonly natalChart: NatalChartResult;
  readonly baseline: NatalBaselineAnalysis;
  readonly numerology: NumerologyProfile;
}

export function analyzeNatalAndNumerology(
  birthInput: WesternBirthInput,
  referenceDate: CivilDate = birthInput.birthDate
): NatalAndNumerologyAnalysis {
  const natalChart = computeNatalChart(birthInput);
  const baseline = analyzeNatalBaseline(natalChart);
  const numerology = computeNumerologyProfile(
    birthInput.birthDate,
    referenceDate,
    birthInput.fullName ?? null
  );

  return {
    natalChart,
    baseline,
    numerology
  };
}

export interface EvaluateRecommendationOptions {
  readonly precomputedSky?: DailySkyEphemeris;
  readonly skySource?: 'DB_CACHE' | 'CORE_COMPUTED';
}

export function evaluateWesternDailyRecommendation(
  birthInput: WesternBirthInput,
  targetInput: WesternTargetInput,
  options: EvaluateRecommendationOptions = {}
): WesternRecommendationResult {
  const intent: WesternDayIntent = targetInput.intent ?? 'GENERAL';
  const observer: ObserverLocation = {
    latitude: targetInput.observerLat ?? DEFAULT_OBSERVER.latitude,
    longitude: targetInput.observerLon ?? DEFAULT_OBSERVER.longitude,
    tzOffsetMin: targetInput.observerTzOffsetMinutes ?? DEFAULT_OBSERVER.tzOffsetMin
  };

  const natalChart = computeNatalChart(birthInput);
  const baseline = analyzeNatalBaseline(natalChart);
  const numerology = computeNumerologyProfile(
    birthInput.birthDate,
    targetInput.targetDate,
    birthInput.fullName ?? null
  );

  const dailySky =
    options.precomputedSky ?? computeDailySkyEphemeris(targetInput.targetDate, observer);
  const skySource = options.skySource ?? (options.precomputedSky ? 'DB_CACHE' : 'CORE_COMPUTED');

  const resonance = evaluateDailyTransitsAndResonance(
    natalChart,
    baseline,
    dailySky,
    numerology,
    intent
  );

  const synthesis = synthesizeWesternRecommendation(
    baseline,
    dailySky,
    numerology,
    resonance,
    intent,
    skySource
  );

  const causalReport = buildCausalReport(
    natalChart,
    baseline,
    dailySky,
    numerology,
    resonance,
    synthesis
  );

  const explanations = [...resonance.explanations, synthesis.spaceExplanation];

  return {
    engineVersion: ENGINE_VERSION,
    targetDate: formatIsoDate(targetInput.targetDate),
    intent,
    natalSummary: {
      astrologyConfidence: natalChart.astrologyConfidence,
      sunSign: natalChart.sunSign,
      moonSign: natalChart.moonSign,
      ascendant: natalChart.ascendant,
      descendant: natalChart.descendant,
      mc: natalChart.mc,
      ic: natalChart.ic,
      chartRuler: natalChart.chartRuler,
      visibleVsHiddenProfile: baseline.visibleVsHiddenProfile,
      elementDistribution: baseline.elementRatios,
      numerology: {
        lifePathNumber: numerology.lifePathNumber,
        expressionNumber: numerology.expressionNumber,
        soulUrgeNumber: numerology.soulUrgeNumber,
        universalDayNumber: numerology.universalDayNumber,
        personalYear: numerology.personalYear,
        personalMonth: numerology.personalMonth,
        personalDayNumber: numerology.personalDayNumber
      }
    },
    skySummary: {
      planetaryDayRuler: dailySky.planetaryDayRuler,
      sunriseLocal: dailySky.sunriseLocal,
      sunsetLocal: dailySky.sunsetLocal,
      dayHourMinutes: dailySky.dayHourMinutes,
      nightHourMinutes: dailySky.nightHourMinutes,
      retrogradePlanets: dailySky.retrogradePlanets,
      isMoonVocAtNoon: dailySky.isMoonVocAtNoon,
      moonSign: dailySky.planets.Moon.zodiacSign
    },
    counterBalance: resonance.counterBalance,
    recommendation: {
      compatibilityScore: synthesis.compatibilityScore,
      compatibilityTier: synthesis.compatibilityTier,
      scoreBreakdown: synthesis.scoreBreakdown,
      primaryElement: synthesis.primaryElement,
      secondaryElement: synthesis.secondaryElement,
      avoidElements: synthesis.avoidElements,
      colors: synthesis.colors,
      luckyNumbers: synthesis.luckyNumbers,
      planetaryHours: resonance.scoredHours,
      spaceGuidance: synthesis.spaceGuidance
    },
    dataProvenance: synthesis.dataProvenance,
    causalReport,
    explanations
  };
}

export interface RangeRecommendationInput {
  readonly startDate: CivilDate;
  readonly endDate: CivilDate;
  readonly intent?: WesternDayIntent;
  readonly observerLat?: number;
  readonly observerLon?: number;
  readonly observerTzOffsetMinutes?: number;
  readonly precomputedSkies?: Readonly<Record<string, DailySkyEphemeris>>;
}

export function evaluateWesternRangeRecommendation(
  birthInput: WesternBirthInput,
  rangeInput: RangeRecommendationInput
): WesternRangeRecommendationResult {
  const intent: WesternDayIntent = rangeInput.intent ?? 'GENERAL';
  const dates = enumerateCivilDates(rangeInput.startDate, rangeInput.endDate);
  if (dates.length > 31) {
    throw new Error(`Range ${dates.length} days exceeds maximum 31 days`);
  }

  const dailyResults: WesternRecommendationResult[] = dates.map((d) => {
    const iso = formatIsoDate(d);
    const cachedSky = rangeInput.precomputedSkies?.[iso];
    const targetInput: WesternTargetInput = {
      targetDate: d,
      intent,
      ...(rangeInput.observerLat !== undefined ? { observerLat: rangeInput.observerLat } : {}),
      ...(rangeInput.observerLon !== undefined ? { observerLon: rangeInput.observerLon } : {}),
      ...(rangeInput.observerTzOffsetMinutes !== undefined
        ? { observerTzOffsetMinutes: rangeInput.observerTzOffsetMinutes }
        : {})
    };
    return evaluateWesternDailyRecommendation(
      birthInput,
      targetInput,
      cachedSky !== undefined ? { precomputedSky: cachedSky, skySource: 'DB_CACHE' } : {}
    );
  });

  const items: WesternRangeDayItem[] = dailyResults.map((r) => ({
    targetDate: r.targetDate,
    compatibilityScore: r.recommendation.compatibilityScore,
    compatibilityTier: r.recommendation.compatibilityTier,
    primaryElement: r.recommendation.primaryElement,
    luckyNumbers: r.recommendation.luckyNumbers.primary,
    counterBalanceActivated: r.counterBalance.activated,
    isMoonVocAtNoon: r.skySummary.isMoonVocAtNoon,
    planetaryDayRuler: r.skySummary.planetaryDayRuler
  }));

  const sortedBest = [...dailyResults]
    .sort((a, b) => {
      const diff = b.recommendation.compatibilityScore - a.recommendation.compatibilityScore;
      if (diff !== 0) return diff;
      return a.targetDate.localeCompare(b.targetDate);
    })
    .slice(0, Math.min(3, dailyResults.length));

  const bestDays: WesternBestDaySummary[] = sortedBest.map((r) => ({
    targetDate: r.targetDate,
    compatibilityScore: r.recommendation.compatibilityScore,
    compatibilityTier: r.recommendation.compatibilityTier,
    primaryElement: r.recommendation.primaryElement,
    summaryReason: `Ngày ${PLANETS[r.skySummary.planetaryDayRuler].nameVi}, điểm ${r.recommendation.compatibilityScore}/100 (${r.recommendation.compatibilityTier})${r.skySummary.isMoonVocAtNoon ? ', lưu ý khung giờ VoC Moon' : ''}.`
  }));

  return {
    engineVersion: ENGINE_VERSION,
    startDate: formatIsoDate(rangeInput.startDate),
    endDate: formatIsoDate(rangeInput.endDate),
    intent,
    totalDays: items.length,
    bestDays,
    items
  };
}
