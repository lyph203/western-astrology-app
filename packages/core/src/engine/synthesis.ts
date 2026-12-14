import {
  ASTRO_ELEMENTS,
  INTENT_WEIGHTS,
  PLANETS,
  RULESET_HASH,
  SOURCE_TABLES
} from '../data/reference-data.js';
import { ENGINE_VERSION } from '../time/civil-date.js';
import type {
  AstroElement,
  ColorSwatch,
  CompatibilityTier,
  DailySkyEphemeris,
  NatalBaselineAnalysis,
  NumerologyProfile,
  WesternDataProvenance,
  WesternDayIntent,
  WesternExplanationItem,
  WesternScoreBreakdown
} from '../types/index.js';
import { renderRuleTemplate } from './causal-explainer.js';
import type { ResonanceEvaluationOutput } from './transits-resonance.js';

const ELEMENT_ORDER: readonly AstroElement[] = ['FIRE', 'EARTH', 'AIR', 'WATER'];

export function getCompatibilityTier(score: number): CompatibilityTier {
  if (score >= 80) return 'EXCELLENT';
  if (score >= 65) return 'GOOD';
  if (score >= 45) return 'NEUTRAL';
  if (score >= 30) return 'CAUTION';
  return 'AVOID';
}

function dedupeSwatches(swatches: readonly ColorSwatch[], limit: number): ColorSwatch[] {
  const seen = new Set<string>();
  const out: ColorSwatch[] = [];
  for (const s of swatches) {
    if (!seen.has(s.hex)) {
      seen.add(s.hex);
      out.push(s);
      if (out.length >= limit) break;
    }
  }
  return out;
}

function dedupeNumbers(nums: readonly number[], exclude: ReadonlySet<number>, limit: number): number[] {
  const seen = new Set<number>(exclude);
  const out: number[] = [];
  for (const n of nums) {
    if (!seen.has(n)) {
      seen.add(n);
      out.push(n);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export interface SynthesisOutput {
  readonly compatibilityScore: number;
  readonly compatibilityTier: CompatibilityTier;
  readonly scoreBreakdown: WesternScoreBreakdown;
  readonly primaryElement: AstroElement;
  readonly secondaryElement: AstroElement;
  readonly avoidElements: readonly AstroElement[];
  readonly colors: {
    readonly primary: readonly ColorSwatch[];
    readonly secondary: readonly ColorSwatch[];
    readonly avoid: readonly ColorSwatch[];
  };
  readonly luckyNumbers: {
    readonly primary: readonly number[];
    readonly secondary: readonly number[];
    readonly masterNumberActive: boolean;
  };
  readonly spaceGuidance: {
    readonly primaryElement: AstroElement;
    readonly lightingVi: string;
    readonly materialsVi: string;
    readonly actionsVi: readonly string[];
  };
  readonly dataProvenance: WesternDataProvenance;
  readonly spaceExplanation: WesternExplanationItem;
}

export function synthesizeWesternRecommendation(
  baseline: NatalBaselineAnalysis,
  dailySky: DailySkyEphemeris,
  numerology: NumerologyProfile,
  resonance: ResonanceEvaluationOutput,
  intent: WesternDayIntent,
  skySource: 'DB_CACHE' | 'CORE_COMPUTED'
): SynthesisOutput {
  const wElem = INTENT_WEIGHTS[intent].elementalWeight;
  const dayRulerElement = PLANETS[dailySky.planetaryDayRuler].element;

  const elementScores = {} as Record<AstroElement, number>;
  for (const e of ELEMENT_ORDER) {
    elementScores[e] =
      wElem * baseline.natalNeed[e] + (1 - wElem) * resonance.elementBoost[e];
  }

  const ranked = [...ELEMENT_ORDER].sort((a, b) => {
    const diff = elementScores[b] - elementScores[a];
    if (Math.abs(diff) > 1e-9) {
      return diff;
    }
    if (resonance.counterBalance.balancingElement === a) return -1;
    if (resonance.counterBalance.balancingElement === b) return 1;
    if (baseline.natalDeficitElement === a) return -1;
    if (baseline.natalDeficitElement === b) return 1;
    if (dayRulerElement === a) return -1;
    if (dayRulerElement === b) return 1;
    return ELEMENT_ORDER.indexOf(a) - ELEMENT_ORDER.indexOf(b);
  });

  const primaryElement = ranked[0]!;
  const secondaryElement = ranked[1]!;
  const avoidElements: AstroElement[] =
    resonance.counterBalance.stressedElement !== null &&
    resonance.counterBalance.stressedElement !== primaryElement
      ? [resonance.counterBalance.stressedElement]
      : [];

  const primaryHourRuler =
    resonance.scoredHours.goldenHours[0]?.ruler ?? dailySky.planetaryDayRuler;

  const primaryColors = dedupeSwatches(ASTRO_ELEMENTS[primaryElement].colors, 2);
  const secondaryColors = dedupeSwatches(
    [
      ...PLANETS[primaryHourRuler].colors.slice(0, 1),
      ...ASTRO_ELEMENTS[secondaryElement].colors.slice(0, 2)
    ],
    2
  );
  const avoidColors =
    avoidElements.length > 0
      ? dedupeSwatches(ASTRO_ELEMENTS[avoidElements[0]!].colors, 2)
      : [];

  const primaryNumbers = dedupeNumbers(
    [numerology.personalDayNumber, ...PLANETS[primaryHourRuler].planetaryNumbers],
    new Set(),
    3
  );
  const secondaryNumbers = dedupeNumbers(
    [numerology.universalDayNumber, numerology.lifePathNumber],
    new Set(primaryNumbers),
    2
  );
  const isMaster = (n: number) => n === 11 || n === 22 || n === 33;
  const masterNumberActive =
    primaryNumbers.some(isMaster) ||
    secondaryNumbers.some(isMaster) ||
    isMaster(numerology.personalDayNumber) ||
    isMaster(numerology.universalDayNumber) ||
    isMaster(numerology.lifePathNumber);

  const baseScore = 60 as const;
  const rawTotal =
    baseScore +
    resonance.planetaryDayDelta +
    resonance.transitsAspectsDelta +
    resonance.retrogradeVocDelta +
    resonance.elementalDelta +
    resonance.numerologyDelta;
  const clampedScore = Math.max(0, Math.min(100, Math.round(rawTotal)));
  const compatibilityTier = getCompatibilityTier(clampedScore);

  const scoreBreakdown: WesternScoreBreakdown = {
    baseScore,
    planetaryDayDelta: resonance.planetaryDayDelta,
    transitsAspectsDelta: resonance.transitsAspectsDelta,
    retrogradeVocDelta: resonance.retrogradeVocDelta,
    elementalDelta: resonance.elementalDelta,
    numerologyDelta: resonance.numerologyDelta,
    rawTotal,
    clampedScore
  };

  const primaryElemRef = ASTRO_ELEMENTS[primaryElement];
  const actionsVi: readonly string[] = resonance.counterBalance.activated
    ? [
        `${primaryElemRef.spaceActionsVi[0]} (hỗ trợ cân bằng trước áp lực ${ASTRO_ELEMENTS[resonance.counterBalance.stressedElement ?? primaryElement].nameVi})`,
        primaryElemRef.spaceActionsVi[1]
      ]
    : primaryElemRef.spaceActionsVi;

  const counterBalanceState = resonance.counterBalance.activated
    ? 'đã kích hoạt'
    : 'không kích hoạt';

  const spaceExplanation = renderRuleTemplate(
    'SPACE_ATMOSPHERE_APPLIED',
    'SPACE',
    'NEUTRAL',
    0,
    {
      primaryElementVi: primaryElemRef.nameVi,
      counterBalanceState,
      lighting: primaryElemRef.lightingVi,
      materials: primaryElemRef.materialsVi
    }
  );

  const dataProvenance: WesternDataProvenance = {
    skySource,
    engineVersion: ENGINE_VERSION,
    rulesetHash: RULESET_HASH,
    sourceTables: SOURCE_TABLES
  };

  return {
    compatibilityScore: clampedScore,
    compatibilityTier,
    scoreBreakdown,
    primaryElement,
    secondaryElement,
    avoidElements,
    colors: {
      primary: primaryColors,
      secondary: secondaryColors,
      avoid: avoidColors
    },
    luckyNumbers: {
      primary: primaryNumbers,
      secondary: secondaryNumbers,
      masterNumberActive
    },
    spaceGuidance: {
      primaryElement,
      lightingVi: primaryElemRef.lightingVi,
      materialsVi: primaryElemRef.materialsVi,
      actionsVi
    },
    dataProvenance,
    spaceExplanation
  };
}
