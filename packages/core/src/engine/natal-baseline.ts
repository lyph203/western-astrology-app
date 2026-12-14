import { DIGNITY_SCORE, PLANETS, ZODIAC_SIGN_BY_CODE, ZODIAC_SIGNS } from '../data/reference-data.js';
import type {
  AstroElement,
  CelestialBodyId,
  NatalBaselineAnalysis,
  NatalChartResult,
  VisibleVsHiddenProfile
} from '../types/index.js';

const ELEMENT_DEFICIT_TIE_ORDER: readonly AstroElement[] = ['EARTH', 'WATER', 'AIR', 'FIRE'];
const ELEMENT_EXCESS_TIE_ORDER: readonly AstroElement[] = ['FIRE', 'AIR', 'WATER', 'EARTH'];

const PLANET_BASE_WEIGHTS: readonly { readonly body: CelestialBodyId; readonly weight: number }[] = [
  { body: 'Sun', weight: 3.0 },
  { body: 'Moon', weight: 2.5 },
  { body: 'Mercury', weight: 1.5 },
  { body: 'Venus', weight: 1.5 },
  { body: 'Mars', weight: 1.5 },
  { body: 'Jupiter', weight: 1.0 },
  { body: 'Saturn', weight: 1.0 },
  { body: 'Uranus', weight: 0.5 },
  { body: 'Neptune', weight: 0.5 },
  { body: 'Pluto', weight: 0.5 }
];

export function buildVisibleVsHiddenProfile(natal: NatalChartResult): VisibleVsHiddenProfile {
  if (
    natal.astrologyConfidence === 'FULL_NATAL_CHART' &&
    natal.ascendant !== null &&
    natal.descendant !== null &&
    natal.mc !== null &&
    natal.ic !== null &&
    natal.houses !== null
  ) {
    const ascRef = ZODIAC_SIGN_BY_CODE[natal.ascendant.sign];
    const dscRef = ZODIAC_SIGN_BY_CODE[natal.descendant.sign];
    const house1 = natal.houses[0]!;
    const house7 = natal.houses[6]!;
    const house12 = natal.houses[11]!;

    return {
      mode: 'FULL_FOUR_ANGLES',
      visible: {
        ascendantSign: natal.ascendant.sign,
        ascendantDeg: natal.ascendant.deg,
        ascendantRuler: natal.chartRuler,
        house1Planets: house1.planets,
        mcSign: natal.mc.sign,
        mcDeg: natal.mc.deg,
        visibleTraitVi: ascRef.visibleTraitVi
      },
      hidden: {
        descendantSign: natal.descendant.sign,
        descendantDeg: natal.descendant.deg,
        descendantRuler: dscRef.classicalRuler,
        house7Planets: house7.planets,
        icSign: natal.ic.sign,
        icDeg: natal.ic.deg,
        house12Planets: house12.planets,
        hiddenTraitVi: dscRef.hiddenShadowTraitVi
      }
    };
  }

  const sunRef = ZODIAC_SIGN_BY_CODE[natal.sunSign];
  const moonRef = ZODIAC_SIGN_BY_CODE[natal.moonSign];

  return {
    mode: 'SUN_MOON_POLARITY_FALLBACK',
    visible: {
      ascendantSign: null,
      ascendantDeg: null,
      ascendantRuler: natal.chartRuler,
      house1Planets: [],
      mcSign: null,
      mcDeg: null,
      visibleTraitVi: sunRef.visibleTraitVi
    },
    hidden: {
      descendantSign: null,
      descendantDeg: null,
      descendantRuler: null,
      house7Planets: [],
      icSign: null,
      icDeg: null,
      house12Planets: [],
      hiddenTraitVi: moonRef.hiddenShadowTraitVi
    }
  };
}

export function analyzeNatalBaseline(natal: NatalChartResult): NatalBaselineAnalysis {
  const scores: Record<AstroElement, number> = {
    FIRE: 0,
    EARTH: 0,
    AIR: 0,
    WATER: 0
  };

  let totalWeight = 0;

  for (const item of PLANET_BASE_WEIGHTS) {
    const sign = natal.planets[item.body].zodiacSign;
    const elem = ZODIAC_SIGN_BY_CODE[sign].element;
    scores[elem] += item.weight;
    totalWeight += item.weight;
  }

  if (natal.ascendant !== null) {
    const ascElem = ZODIAC_SIGN_BY_CODE[natal.ascendant.sign].element;
    scores[ascElem] += 2.5;
    totalWeight += 2.5;
  }

  if (natal.chartRuler !== 'Sun') {
    const rulerSign = natal.planets[natal.chartRuler].zodiacSign;
    const rulerElem = ZODIAC_SIGN_BY_CODE[rulerSign].element;
    scores[rulerElem] += 2.0;
    totalWeight += 2.0;
  }

  const exactRatios: Record<AstroElement, number> = {
    FIRE: scores.FIRE / totalWeight,
    EARTH: scores.EARTH / totalWeight,
    AIR: scores.AIR / totalWeight,
    WATER: scores.WATER / totalWeight
  };

  const elementRatios: Record<AstroElement, number> = {
    FIRE: Number(exactRatios.FIRE.toFixed(2)),
    EARTH: Number(exactRatios.EARTH.toFixed(2)),
    AIR: Number(exactRatios.AIR.toFixed(2)),
    WATER: Number(exactRatios.WATER.toFixed(2))
  };

  let natalDeficitElement: AstroElement | null = null;
  let minRatio = Infinity;
  for (const elem of ELEMENT_DEFICIT_TIE_ORDER) {
    const r = exactRatios[elem];
    if (r < 0.15 && r < minRatio - 1e-9) {
      minRatio = r;
      natalDeficitElement = elem;
    }
  }

  let natalExcessElement: AstroElement | null = null;
  let maxRatio = -Infinity;
  for (const elem of ELEMENT_EXCESS_TIE_ORDER) {
    const r = exactRatios[elem];
    if (r > 0.42 && r > maxRatio + 1e-9) {
      maxRatio = r;
      natalExcessElement = elem;
    }
  }

  const natalNeed: Record<AstroElement, number> = {
    FIRE: Math.round((0.25 - exactRatios.FIRE) * 100),
    EARTH: Math.round((0.25 - exactRatios.EARTH) * 100),
    AIR: Math.round((0.25 - exactRatios.AIR) * 100),
    WATER: Math.round((0.25 - exactRatios.WATER) * 100)
  };

  const chartRulerDignity = natal.planets[natal.chartRuler].dignity;
  const visibleVsHiddenProfile = buildVisibleVsHiddenProfile(natal);

  return {
    elementRatios,
    natalDeficitElement,
    natalExcessElement,
    natalNeed,
    chartRulerDignity,
    visibleVsHiddenProfile
  };
}

export function getChartRulerDignityScore(natal: NatalChartResult): number {
  return DIGNITY_SCORE[natal.planets[natal.chartRuler].dignity];
}

export function getSunClassicalRuler(natal: NatalChartResult) {
  return ZODIAC_SIGN_BY_CODE[natal.sunSign].classicalRuler;
}

export function getOppositeSignCode(signCode: keyof typeof ZODIAC_SIGN_BY_CODE) {
  const idx = ZODIAC_SIGN_BY_CODE[signCode].id;
  return ZODIAC_SIGNS[(idx + 6) % 12]!.signId;
}

export function getPlanetNameVi(body: keyof typeof PLANETS): string {
  return PLANETS[body].nameVi;
}
