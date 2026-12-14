import { computeTransitAspects } from '../astronomy/aspects.js';
import { isUtcMsInVocWindows } from '../astronomy/voc-moon.js';
import {
  ASTRO_ELEMENTS,
  DIGNITY_LABEL_VI,
  INTENT_WEIGHTS,
  MAJOR_ASPECTS,
  NUMEROLOGY_MATRIX,
  PLANETS,
  ZODIAC_SIGN_BY_CODE
} from '../data/reference-data.js';
import type {
  AstroElement,
  ClassicalPlanetId,
  CounterBalanceResult,
  DailySkyEphemeris,
  NatalBaselineAnalysis,
  NatalChartResult,
  NumerologyProfile,
  ScoredCautionHour,
  ScoredGoldenHour,
  TransitAspect,
  WesternDayIntent,
  WesternExplanationItem
} from '../types/index.js';
import { getOppositeSignCode } from './natal-baseline.js';
import { renderRuleTemplate } from './causal-explainer.js';

const ACTION_INTENTS: ReadonlySet<WesternDayIntent> = new Set([
  'SIGN_CONTRACT',
  'CAREER_WEALTH',
  'COMMUNICATION'
]);

const RETROGRADE_CAUTION_MAP: Readonly<Record<string, string>> = {
  MERCURY_RETROGRADE: 'Sao Thủy đang nghịch hành',
  VENUS_RETROGRADE: 'Sao Kim đang nghịch hành',
  MARS_RETROGRADE: 'Sao Hỏa đang nghịch hành',
  MOON_VOC_OVERLAP: 'Trùng khung giờ Mặt Trăng Void-of-Course',
  LOW_INTENT_RESONANCE: 'Năng lượng giờ kém tương thích với mục đích ngày'
};

export interface ScoredHoursOutput {
  readonly goldenHours: readonly ScoredGoldenHour[];
  readonly cautionHours: readonly ScoredCautionHour[];
}

export function scorePlanetaryHours(
  natal: NatalChartResult,
  dailySky: DailySkyEphemeris,
  intent: WesternDayIntent
): ScoredHoursOutput {
  const intentRef = INTENT_WEIGHTS[intent];
  const sunRuler = ZODIAC_SIGN_BY_CODE[natal.sunSign].classicalRuler;
  const isActionIntent = ACTION_INTENTS.has(intent);

  interface CandidateSlot {
    readonly hourNumber: number;
    readonly period: 'DAY' | 'NIGHT';
    readonly ruler: ClassicalPlanetId;
    readonly startLocal: string;
    readonly endLocal: string;
    readonly score: number;
    readonly isInnerRetrograde: boolean;
    readonly overlapsVoc: boolean;
    readonly cautionReason: string | null;
  }

  const evaluated: CandidateSlot[] = dailySky.planetaryHours.map((slot) => {
    let score = 50;
    if (slot.ruler === intentRef.favoredPlanets[0]) {
      score += 20;
    } else if (
      slot.ruler === intentRef.favoredPlanets[1] ||
      slot.ruler === intentRef.favoredPlanets[2]
    ) {
      score += 12;
    }

    if (
      slot.ruler === natal.chartRuler ||
      (natal.astrologyConfidence === 'PARTIAL_NO_BIRTH_TIME' && slot.ruler === sunRuler)
    ) {
      score += 15;
    }

    const planetPos = dailySky.planets[slot.ruler];
    const planetRef = PLANETS[slot.ruler];
    const isInnerRetrograde =
      planetRef.retrogradeTier === 'INNER_PERSONAL' && planetPos.isRetrograde;

    if (planetRef.retrogradeTier === 'SOCIAL_OUTER' && planetPos.isRetrograde) {
      score -= 6;
    }

    let overlapsVoc = false;
    for (const w of dailySky.moonVocWindows) {
      if (slot.startUtcMs < w.endUtcMs && slot.endUtcMs > w.startUtcMs) {
        overlapsVoc = true;
        break;
      }
    }
    if (overlapsVoc && isActionIntent) {
      score -= 18;
    }

    if (slot.period === 'DAY') {
      score += 10;
    }

    let cautionReason: string | null = null;
    if (isInnerRetrograde) {
      cautionReason = `${slot.ruler.toUpperCase()}_RETROGRADE`;
    } else if (overlapsVoc && isActionIntent) {
      cautionReason = 'MOON_VOC_OVERLAP';
    } else if (score < 45) {
      cautionReason = 'LOW_INTENT_RESONANCE';
    }

    return {
      hourNumber: slot.hourNumber,
      period: slot.period,
      ruler: slot.ruler,
      startLocal: slot.startLocal,
      endLocal: slot.endLocal,
      score,
      isInnerRetrograde,
      overlapsVoc,
      cautionReason
    };
  });

  const goldenCandidates = evaluated
    .filter((s) => !s.isInnerRetrograde && s.score >= 65)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.period !== b.period) return a.period === 'DAY' ? -1 : 1;
      return a.hourNumber - b.hourNumber;
    })
    .slice(0, 3)
    .map(
      (s): ScoredGoldenHour => ({
        hourNumber: s.hourNumber,
        period: s.period,
        ruler: s.ruler,
        startLocal: s.startLocal,
        endLocal: s.endLocal,
        score: s.score
      })
    );

  const cautionCandidates = evaluated
    .filter((s) => s.cautionReason !== null)
    .sort((a, b) => {
      if (a.isInnerRetrograde !== b.isInnerRetrograde) {
        return a.isInnerRetrograde ? -1 : 1;
      }
      if (a.period !== b.period) {
        return a.period === 'DAY' ? -1 : 1;
      }
      if (a.score !== b.score) {
        return a.score - b.score;
      }
      return a.hourNumber - b.hourNumber;
    })
    .slice(0, 2)
    .map(
      (s): ScoredCautionHour => ({
        hourNumber: s.hourNumber,
        period: s.period,
        ruler: s.ruler,
        startLocal: s.startLocal,
        endLocal: s.endLocal,
        reason: s.cautionReason!,
        reasonVi: RETROGRADE_CAUTION_MAP[s.cautionReason!] ?? 'Khung giờ cần thận trọng'
      })
    );

  return {
    goldenHours: goldenCandidates,
    cautionHours: cautionCandidates
  };
}

export interface ResonanceEvaluationOutput {
  readonly planetaryDayDelta: number;
  readonly transitsAspectsDelta: number;
  readonly retrogradeVocDelta: number;
  readonly elementalDelta: number;
  readonly numerologyDelta: number;
  readonly elementBoost: Readonly<Record<AstroElement, number>>;
  readonly counterBalance: CounterBalanceResult;
  readonly scoredHours: ScoredHoursOutput;
  readonly aspects: readonly TransitAspect[];
  readonly explanations: readonly WesternExplanationItem[];
  readonly numerologyRelationVi: string;
  readonly dailyAngleImpactVi: string;
  readonly hardAspectsSummaryVi: string;
}

export function evaluateDailyTransitsAndResonance(
  natal: NatalChartResult,
  baseline: NatalBaselineAnalysis,
  dailySky: DailySkyEphemeris,
  numerology: NumerologyProfile,
  intent: WesternDayIntent
): ResonanceEvaluationOutput {
  const intentRef = INTENT_WEIGHTS[intent];
  const sunRuler = ZODIAC_SIGN_BY_CODE[natal.sunSign].classicalRuler;
  const explanations: WesternExplanationItem[] = [];

  const elementBoost: Record<AstroElement, number> = {
    FIRE: 0,
    EARTH: 0,
    AIR: 0,
    WATER: 0
  };

  // Step 2 baseline explanations
  if (natal.astrologyConfidence === 'PARTIAL_NO_BIRTH_TIME') {
    explanations.push(
      renderRuleTemplate('MISSING_BIRTH_TIME_FALLBACK', 'NATAL', 'WARNING', 0, {
        chartRuler: natal.chartRuler
      })
    );
    explanations.push(
      renderRuleTemplate('VISIBLE_HIDDEN_FALLBACK_NO_ANGLES', 'NATAL', 'NEUTRAL', 0, {
        sunSign: ZODIAC_SIGN_BY_CODE[natal.sunSign].nameVi,
        moonSign: ZODIAC_SIGN_BY_CODE[natal.moonSign].nameVi,
        oppositeSunSign: ZODIAC_SIGN_BY_CODE[getOppositeSignCode(natal.sunSign)].nameVi
      })
    );
  }

  explanations.push(
    renderRuleTemplate('NATAL_CHART_RULER_DIGNITY', 'NATAL', 'NEUTRAL', 0, {
      chartRuler: PLANETS[natal.chartRuler].nameVi,
      natalRulerSign: ZODIAC_SIGN_BY_CODE[natal.planets[natal.chartRuler].zodiacSign].nameVi,
      dignityLabel: DIGNITY_LABEL_VI[baseline.chartRulerDignity]
    })
  );

  // Tier 1: Planetary Day & Hours
  let planetaryDayDelta = 0;
  const dayRuler = dailySky.planetaryDayRuler;
  const dayRulerRef = PLANETS[dayRuler];

  if (dayRuler === natal.chartRuler || dayRuler === sunRuler) {
    planetaryDayDelta += 6;
    elementBoost[dayRulerRef.element] += 12;
    explanations.push(
      renderRuleTemplate('PLANETARY_DAY_HARMONY', 'PLANETARY_TIME', 'POSITIVE', 6, {
        dayRuler: dayRulerRef.nameVi,
        chartRuler: PLANETS[natal.chartRuler].nameVi,
        impactScore: 6
      })
    );
  }

  if (intentRef.favoredPlanets.includes(dayRuler)) {
    planetaryDayDelta += 5;
    elementBoost[dayRulerRef.element] += 10;
    explanations.push(
      renderRuleTemplate('PLANETARY_DAY_INTENT_FIT', 'PLANETARY_TIME', 'POSITIVE', 5, {
        dayRuler: dayRulerRef.nameVi,
        intentVi: intentRef.nameVi,
        impactScore: 5
      })
    );
  }

  const dayRulerSkyPos = dailySky.planets[dayRuler];
  if (dayRulerSkyPos.dignity === 'DETRIMENT' || dayRulerSkyPos.dignity === 'FALL') {
    planetaryDayDelta -= 4;
    explanations.push(
      renderRuleTemplate('PLANETARY_DAY_DIGNITY_WEAK', 'PLANETARY_TIME', 'NEGATIVE', -4, {
        dayRuler: dayRulerRef.nameVi,
        skySign: ZODIAC_SIGN_BY_CODE[dayRulerSkyPos.zodiacSign].nameVi,
        dignityLabel: DIGNITY_LABEL_VI[dayRulerSkyPos.dignity],
        impactScore: -4
      })
    );
  }

  const scoredHours = scorePlanetaryHours(natal, dailySky, intent);
  if (scoredHours.goldenHours.length > 0) {
    const goldenHoursText = scoredHours.goldenHours
      .map((h) => `${h.startLocal}–${h.endLocal}`)
      .join(', ');
    const goldenRulersText = scoredHours.goldenHours
      .map((h) => PLANETS[h.ruler].nameVi)
      .join(', ');
    explanations.push(
      renderRuleTemplate('PLANETARY_GOLDEN_HOURS_SELECTED', 'PLANETARY_TIME', 'POSITIVE', 0, {
        sunriseLocal: dailySky.sunriseLocal,
        sunsetLocal: dailySky.sunsetLocal,
        goldenHoursText,
        goldenRulersText
      })
    );
  }

  // Tier 2: Transits, 5 Major Aspects, Retrograde, VoC Moon & Counter-Balancing
  const referenceUtcMs = Date.parse(dailySky.referenceUtc);
  const aspects = computeTransitAspects(natal, dailySky.planets, referenceUtcMs);

  const rawAspectSum = aspects.reduce((acc, a) => acc + a.impactScore, 0);
  const transitsAspectsDelta = Math.max(-22, Math.min(22, Math.round(rawAspectSum)));

  const harmoniousAspects = aspects
    .filter((a) => a.impactScore > 0)
    .slice(0, 2);
  for (const a of harmoniousAspects) {
    explanations.push(
      renderRuleTemplate(
        'TRANSIT_HARMONIOUS_ASPECT',
        'TRANSITS',
        'POSITIVE',
        Math.round(a.impactScore),
        {
          transitBody: a.transitBody,
          transitSign: ZODIAC_SIGN_BY_CODE[a.transitSign].nameVi,
          aspectNameVi: MAJOR_ASPECTS[a.aspectType].nameVi,
          orbDeg: a.orbDeg,
          motionState: a.motionState,
          natalTarget: a.natalTarget,
          impactScore: Math.round(a.impactScore)
        }
      )
    );
  }

  const hardAspects = aspects
    .filter((a) => a.impactScore < 0)
    .slice(0, 2);
  for (const a of hardAspects) {
    explanations.push(
      renderRuleTemplate(
        'TRANSIT_HARD_ASPECT',
        'TRANSITS',
        'NEGATIVE',
        Math.round(a.impactScore),
        {
          transitBody: a.transitBody,
          transitSign: ZODIAC_SIGN_BY_CODE[a.transitSign].nameVi,
          aspectNameVi: MAJOR_ASPECTS[a.aspectType].nameVi,
          orbDeg: a.orbDeg,
          motionState: a.motionState,
          natalTarget: a.natalTarget,
          impactScore: Math.round(a.impactScore)
        }
      )
    );
  }

  const dscActivations = aspects.filter((a) => a.activatesDscHidden);
  if (dscActivations.length > 0 && natal.descendant !== null) {
    const topDsc = dscActivations[0]!;
    const houseLabel = topDsc.natalHouse === 1 ? 'Nhà 7 / Nhà 12' : `Nhà ${topDsc.natalHouse ?? 7}`;
    explanations.push(
      renderRuleTemplate('TRANSIT_ACTIVATES_DSC_HIDDEN', 'TRANSITS', 'WARNING', 0, {
        transitBody: topDsc.transitBody,
        transitSign: topDsc.transitSign,
        dscSign: natal.descendant.sign,
        houseLabel,
        orbDeg: topDsc.orbDeg,
        hiddenTraitVi: baseline.visibleVsHiddenProfile.hidden.hiddenTraitVi
      })
    );
  }

  const mcActivations = aspects.filter((a) => a.activatesMcPublic);
  if (mcActivations.length > 0 && natal.mc !== null) {
    const topMc = mcActivations[0]!;
    explanations.push(
      renderRuleTemplate('TRANSIT_ACTIVATES_MC_PUBLIC', 'TRANSITS', 'NEUTRAL', 0, {
        transitBody: topMc.transitBody,
        transitSign: topMc.transitSign,
        mcSign: natal.mc.sign,
        orbDeg: topMc.orbDeg
      })
    );
  }

  let retrogradeVocDelta = 0;
  const mercurySky = dailySky.planets.Mercury;
  const venusSky = dailySky.planets.Venus;
  const marsSky = dailySky.planets.Mars;

  const mercurySensitive = intent === 'COMMUNICATION' || intent === 'SIGN_CONTRACT';
  const venusSensitive = intent === 'LOVE_SOCIAL' || intent === 'CREATIVITY';
  const marsSensitive = intent === 'CAREER_WEALTH' || intent === 'GENERAL';

  if (mercurySky.isRetrograde) {
    const penalty = mercurySensitive ? -10 : -4;
    retrogradeVocDelta += penalty;
    explanations.push(
      renderRuleTemplate('RETROGRADE_CAUTION', 'TRANSITS', 'WARNING', penalty, {
        planetNameVi: PLANETS.Mercury.nameVi,
        dailySpeedDeg: mercurySky.dailySpeedDeg,
        intentVi: intentRef.nameVi,
        impactScore: penalty
      })
    );
  }
  if (venusSky.isRetrograde) {
    const penalty = venusSensitive ? -8 : -3;
    retrogradeVocDelta += penalty;
    explanations.push(
      renderRuleTemplate('RETROGRADE_CAUTION', 'TRANSITS', 'WARNING', penalty, {
        planetNameVi: PLANETS.Venus.nameVi,
        dailySpeedDeg: venusSky.dailySpeedDeg,
        intentVi: intentRef.nameVi,
        impactScore: penalty
      })
    );
  }
  if (marsSky.isRetrograde) {
    const penalty = marsSensitive ? -7 : -3;
    retrogradeVocDelta += penalty;
    explanations.push(
      renderRuleTemplate('RETROGRADE_CAUTION', 'TRANSITS', 'WARNING', penalty, {
        planetNameVi: PLANETS.Mars.nameVi,
        dailySpeedDeg: marsSky.dailySpeedDeg,
        intentVi: intentRef.nameVi,
        impactScore: penalty
      })
    );
  }

  const daytimeVocMs = dailySky.moonVocWindows.reduce((acc, w) => {
    const day08UtcMs = referenceUtcMs - 4 * 3_600_000;
    const day18UtcMs = referenceUtcMs + 6 * 3_600_000;
    const overlapStart = Math.max(w.startUtcMs, day08UtcMs);
    const overlapEnd = Math.min(w.endUtcMs, day18UtcMs);
    return acc + Math.max(0, overlapEnd - overlapStart);
  }, 0);

  const hasSignificantVoc =
    dailySky.isMoonVocAtNoon ||
    isUtcMsInVocWindows(referenceUtcMs, dailySky.moonVocWindows) ||
    daytimeVocMs >= 3 * 3_600_000;

  if (hasSignificantVoc) {
    const vocPenalty = intentRef.vocMoonPenalty;
    retrogradeVocDelta += vocPenalty;
    const activeVocWindow = dailySky.moonVocWindows[0];
    const vocSign = activeVocWindow
      ? ZODIAC_SIGN_BY_CODE[activeVocWindow.sign].nameVi
      : ZODIAC_SIGN_BY_CODE[dailySky.planets.Moon.zodiacSign].nameVi;
    const nextSign = activeVocWindow
      ? ZODIAC_SIGN_BY_CODE[activeVocWindow.nextSign].nameVi
      : ZODIAC_SIGN_BY_CODE[dailySky.planets.Moon.zodiacSign].nameVi;
    const ingressLocal = activeVocWindow?.nextSignIngressLocal ?? '24:00:00';
    const vocAdvice =
      vocPenalty < 0
        ? 'tránh chốt quyết định lớn hoặc ký kết mới trong khung giờ Trống Lịch'
        : 'phù hợp nghỉ ngơi, thu dọn và chiêm nghiệm nội tâm';
    explanations.push(
      renderRuleTemplate('MOON_VOID_OF_COURSE', 'TRANSITS', 'WARNING', vocPenalty, {
        vocSign,
        nextSign,
        ingressLocal,
        vocAdvice,
        impactScore: vocPenalty >= 0 ? `+${vocPenalty}` : `${vocPenalty}`
      })
    );
  }

  // Counter-Balancing check
  const hardPersonalAspects = aspects.filter(
    (a) =>
      a.isPersonalTarget &&
      (a.aspectType === 'SQUARE' || a.aspectType === 'OPPOSITION') &&
      a.orbDeg <= 3.0
  );
  const hardPersonalCount = hardPersonalAspects.length;
  const sensitiveRx =
    (mercurySky.isRetrograde && mercurySensitive) ||
    (venusSky.isRetrograde && venusSensitive) ||
    (marsSky.isRetrograde && marsSensitive);

  let counterBalance: CounterBalanceResult = {
    activated: false,
    triggerReason: null,
    triggerSummaryVi: null,
    stressedElement: null,
    balancingElement: null
  };

  if (hardPersonalCount >= 1 || sensitiveRx) {
    let stressedElement: AstroElement;
    if (mercurySky.isRetrograde && mercurySensitive) {
      stressedElement = 'AIR';
    } else if (hardPersonalAspects.length > 0) {
      const tightest = [...hardPersonalAspects].sort((a, b) => a.orbDeg - b.orbDeg)[0]!;
      stressedElement = ZODIAC_SIGN_BY_CODE[tightest.transitSign].element;
    } else if (venusSky.isRetrograde && venusSensitive) {
      stressedElement = ZODIAC_SIGN_BY_CODE[venusSky.zodiacSign].element;
    } else {
      stressedElement = ZODIAC_SIGN_BY_CODE[marsSky.zodiacSign].element;
    }

    let balancingElement: AstroElement;
    if (
      (mercurySky.isRetrograde && mercurySensitive) ||
      stressedElement === 'AIR' ||
      stressedElement === 'FIRE'
    ) {
      balancingElement = 'EARTH';
    } else if (stressedElement === 'EARTH') {
      balancingElement = 'AIR';
    } else {
      balancingElement = 'EARTH';
    }

    elementBoost[balancingElement] += 35;
    if (stressedElement !== balancingElement) {
      elementBoost[stressedElement] -= 20;
    }

    const triggerParts: string[] = [];
    if (mercurySky.isRetrograde && mercurySensitive) {
      triggerParts.push('Sao Thủy đang nghịch hành');
    } else if (venusSky.isRetrograde && venusSensitive) {
      triggerParts.push('Sao Kim đang nghịch hành');
    } else if (marsSky.isRetrograde && marsSensitive) {
      triggerParts.push('Sao Hỏa đang nghịch hành');
    }

    if (hardPersonalCount >= 1) {
      const aspectDesc = hardPersonalAspects
        .slice(0, 2)
        .map(
          (a) =>
            `${a.transitBody} ${MAJOR_ASPECTS[a.aspectType].nameVi.toLowerCase()} ${a.natalTarget} ${a.orbDeg.toFixed(2)}°`
        )
        .join(', ');
      triggerParts.push(`${hardPersonalCount} góc chiếu căng thẳng (${aspectDesc})`);
    }

    const triggerReason =
      mercurySky.isRetrograde && mercurySensitive && hardPersonalCount >= 1
        ? 'MERCURY_RETROGRADE_AND_HARD_PERSONAL_ASPECTS'
        : sensitiveRx
          ? 'INNER_PLANET_RETROGRADE_SENSITIVE_INTENT'
          : 'HARD_PERSONAL_ASPECTS';

    const triggerSummaryVi = triggerParts.join(' kết hợp ');

    counterBalance = {
      activated: true,
      triggerReason,
      triggerSummaryVi,
      stressedElement,
      balancingElement
    };

    explanations.push(
      renderRuleTemplate('COUNTER_BALANCE_ACTIVATED', 'COUNTER_BALANCE', 'POSITIVE', 0, {
        triggerSummary: triggerSummaryVi,
        balancingElementVi: ASTRO_ELEMENTS[balancingElement].nameVi
      })
    );
  }

  // Tier 3: Elemental Resonance
  let elementalDelta = 0;
  const transitSunElem = ZODIAC_SIGN_BY_CODE[dailySky.planets.Sun.zodiacSign].element;
  const transitMoonElem = ZODIAC_SIGN_BY_CODE[dailySky.planets.Moon.zodiacSign].element;

  if (
    baseline.natalDeficitElement !== null &&
    (transitSunElem === baseline.natalDeficitElement ||
      transitMoonElem === baseline.natalDeficitElement)
  ) {
    elementalDelta += 8;
    elementBoost[baseline.natalDeficitElement] += 12;
    const ratioPct = Math.round(baseline.elementRatios[baseline.natalDeficitElement] * 100);
    explanations.push(
      renderRuleTemplate('ELEMENTAL_DEFICIT_FILLED', 'ELEMENTAL', 'POSITIVE', 8, {
        deficitElementVi: ASTRO_ELEMENTS[baseline.natalDeficitElement].nameVi,
        ratioPct,
        impactScore: 8
      })
    );
  }

  if (
    baseline.natalExcessElement !== null &&
    (transitSunElem === baseline.natalExcessElement ||
      transitMoonElem === baseline.natalExcessElement)
  ) {
    elementalDelta -= 5;
    const counterElem = ASTRO_ELEMENTS[baseline.natalExcessElement].counterElement;
    elementBoost[counterElem] += 8;
    const ratioPct = Math.round(baseline.elementRatios[baseline.natalExcessElement] * 100);
    explanations.push(
      renderRuleTemplate('ELEMENTAL_EXCESS_CAUTION', 'ELEMENTAL', 'NEGATIVE', -5, {
        excessElementVi: ASTRO_ELEMENTS[baseline.natalExcessElement].nameVi,
        ratioPct,
        counterElementVi: ASTRO_ELEMENTS[counterElem].nameVi,
        impactScore: -5
      })
    );
  }

  // Tier 4: Pythagorean Numerology
  let numerologyDelta = 0;
  const lifePathRef = NUMEROLOGY_MATRIX[numerology.lifePathNumber]!;
  let numerologyRelationVi = 'trung hòa với';

  if (
    numerology.personalDayNumber === numerology.lifePathNumber ||
    lifePathRef.harmoniousWith.includes(numerology.personalDayNumber)
  ) {
    numerologyDelta += 7;
    numerologyRelationVi = 'tương hợp với';
    explanations.push(
      renderRuleTemplate('NUMEROLOGY_HARMONY', 'NUMEROLOGY', 'POSITIVE', 7, {
        personalDayNumber: numerology.personalDayNumber,
        lifePathNumber: numerology.lifePathNumber,
        impactScore: 7
      })
    );
  } else if (lifePathRef.challengingWith.includes(numerology.personalDayNumber)) {
    numerologyDelta -= 6;
    numerologyRelationVi = 'đối lập nhẹ với';
    explanations.push(
      renderRuleTemplate('NUMEROLOGY_CHALLENGE', 'NUMEROLOGY', 'NEGATIVE', -6, {
        personalDayNumber: numerology.personalDayNumber,
        lifePathNumber: numerology.lifePathNumber,
        impactScore: -6
      })
    );
  }

  const isMasterPersonal =
    numerology.personalDayNumber === 11 ||
    numerology.personalDayNumber === 22 ||
    numerology.personalDayNumber === 33;
  const isMasterUniversal =
    numerology.universalDayNumber === 11 ||
    numerology.universalDayNumber === 22 ||
    numerology.universalDayNumber === 33;

  if (isMasterPersonal || isMasterUniversal) {
    numerologyDelta += 4;
    const masterNumber = isMasterPersonal
      ? numerology.personalDayNumber
      : numerology.universalDayNumber;
    explanations.push(
      renderRuleTemplate('NUMEROLOGY_MASTER_DAY', 'NUMEROLOGY', 'POSITIVE', 4, {
        masterNumber,
        impactScore: 4
      })
    );
  }

  if (intentRef.favoredNumbers.includes(numerology.personalDayNumber)) {
    numerologyDelta += 4;
  }

  if (numerology.normalizedFullName === null) {
    explanations.push(
      renderRuleTemplate('FULL_NAME_NUMEROLOGY_SKIPPED', 'NUMEROLOGY', 'NEUTRAL', 0, {
        lifePathNumber: numerology.lifePathNumber,
        personalDayNumber: numerology.personalDayNumber
      })
    );
  }

  // Narrative summaries for CausalReport
  const hardAspectsSummaryVi =
    hardAspects.length > 0
      ? hardAspects
          .map(
            (a) =>
              `${a.transitBody} ${MAJOR_ASPECTS[a.aspectType].nameVi.toLowerCase()} ${a.natalTarget} (${a.orbDeg.toFixed(2)}°)`
          )
          .join(', ')
      : 'không có góc chiếu căng thẳng mạnh';

  let dailyAngleImpactVi: string;
  if (natal.astrologyConfidence === 'FULL_NATAL_CHART') {
    if (dscActivations.length > 0 && mcActivations.length > 0) {
      dailyAngleImpactVi = `Transit ${dscActivations[0]!.transitBody} (${dscActivations[0]!.orbDeg.toFixed(2)}°) kích hoạt Cung Lặn và Nhà ẩn đồng thời ${mcActivations[0]!.transitBody} chiếu Thiên Đỉnh MC, đòi hỏi cân bằng giữa hình ảnh công khai và phản ứng nội tâm`;
    } else if (dscActivations.length > 0) {
      dailyAngleImpactVi = `Transit ${dscActivations[0]!.transitBody} (${dscActivations[0]!.orbDeg.toFixed(2)}°) tại ${ZODIAC_SIGN_BY_CODE[dscActivations[0]!.transitSign].nameVi} đang kích hoạt Cung Lặn và Nhà ẩn, dễ làm lộ phần tâm lý ẩn qua tương tác đối tác`;
    } else if (mcActivations.length > 0) {
      dailyAngleImpactVi = `Transit ${mcActivations[0]!.transitBody} (${mcActivations[0]!.orbDeg.toFixed(2)}°) chiếu tới Thiên Đỉnh MC, đặt hình ảnh công khai và trách nhiệm nghề nghiệp làm tâm điểm`;
    } else {
      dailyAngleImpactVi = 'các góc chiếu trong ngày giữ nhịp ổn định trên cả trục công khai lẫn đời sống nội tâm';
    }
  } else {
    dailyAngleImpactVi = 'cần bổ sung giờ sinh và tọa độ để mở khóa phân tích trục Cung Mọc – Cung Lặn và 12 Nhà';
  }

  return {
    planetaryDayDelta,
    transitsAspectsDelta,
    retrogradeVocDelta,
    elementalDelta,
    numerologyDelta,
    elementBoost,
    counterBalance,
    scoredHours,
    aspects,
    explanations,
    numerologyRelationVi,
    dailyAngleImpactVi,
    hardAspectsSummaryVi
  };
}
