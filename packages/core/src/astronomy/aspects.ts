import * as Astronomy from 'astronomy-engine';
import { CLASSICAL_PLANETS, MAJOR_ASPECTS_LIST, ZODIAC_SIGN_BY_CODE } from '../data/reference-data.js';
import type {
  AspectMotionState,
  CelestialBodyId,
  ClassicalPlanetId,
  MajorAspectType,
  NatalChartResult,
  NatalTargetId,
  PlanetPosition,
  TransitAspect,
  ZodiacSignId
} from '../types/index.js';
import { getBodyEclipticPosition } from './ecliptic.js';

export function angularSeparationDeg(lonA: number, lonB: number): number {
  const diff = Math.abs(lonA - lonB) % 360;
  return diff > 180 ? 360 - diff : diff;
}

const NATAL_BODY_TARGETS: readonly CelestialBodyId[] = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars'
];

const PERSONAL_NATAL_TARGETS: ReadonlySet<NatalTargetId> = new Set([
  'Sun',
  'Moon',
  'Ascendant',
  'Mercury',
  'Venus',
  'Mars'
]);

const MALEFIC_BODIES: ReadonlySet<ClassicalPlanetId> = new Set(['Mars', 'Saturn']);

interface NatalPointTarget {
  readonly targetId: NatalTargetId;
  readonly elonDeg: number;
  readonly sign: ZodiacSignId;
  readonly houseNumber: number | null;
}

function getAspectImpact(
  transitBody: ClassicalPlanetId,
  aspectType: MajorAspectType,
  baseScoreWeight: number,
  tightnessFactor: number,
  motionState: AspectMotionState
): number {
  let effectiveWeight = baseScoreWeight;
  if (aspectType === 'CONJUNCTION') {
    effectiveWeight = MALEFIC_BODIES.has(transitBody) ? -4 : 6;
  }
  const motionFactor = motionState === 'APPLYING' ? 1.15 : 0.85;
  return Number((effectiveWeight * tightnessFactor * motionFactor).toFixed(2));
}

export function computeTransitAspects(
  natalChart: NatalChartResult,
  transitPlanets: Readonly<Record<CelestialBodyId, PlanetPosition>>,
  transitUtcMs: number
): TransitAspect[] {
  const tPlus1h = Astronomy.MakeTime(new Date(transitUtcMs + 3_600_000));
  const transitPlus1h = {} as Record<ClassicalPlanetId, number>;
  for (const body of CLASSICAL_PLANETS) {
    transitPlus1h[body] = getBodyEclipticPosition(body, tPlus1h).elonDeg;
  }

  const natalTargets: NatalPointTarget[] = [];
  for (const body of NATAL_BODY_TARGETS) {
    const p = natalChart.planets[body];
    natalTargets.push({
      targetId: body,
      elonDeg: p.elonDeg,
      sign: p.zodiacSign,
      houseNumber: p.houseNumber ?? null
    });
  }
  if (natalChart.ascendant !== null) {
    natalTargets.push({
      targetId: 'Ascendant',
      elonDeg: natalChart.ascendant.deg,
      sign: natalChart.ascendant.sign,
      houseNumber: 1
    });
  }
  if (natalChart.mc !== null) {
    natalTargets.push({
      targetId: 'MC',
      elonDeg: natalChart.mc.deg,
      sign: natalChart.mc.sign,
      houseNumber: 10
    });
  }

  const aspects: TransitAspect[] = [];

  for (const transitBody of CLASSICAL_PLANETS) {
    const tPos = transitPlanets[transitBody];
    const tLonPlus1h = transitPlus1h[transitBody];
    const isTransitLuminary = transitBody === 'Sun' || transitBody === 'Moon';

    for (const natal of natalTargets) {
      const isNatalLuminary = natal.targetId === 'Sun' || natal.targetId === 'Moon';
      const deltaNow = angularSeparationDeg(tPos.elonDeg, natal.elonDeg);
      const deltaLater = angularSeparationDeg(tLonPlus1h, natal.elonDeg);

      for (const aspectRef of MAJOR_ASPECTS_LIST) {
        const maxAllowedOrb =
          aspectRef.defaultOrb +
          (isTransitLuminary || isNatalLuminary ? aspectRef.luminaryBonusOrb : 0);
        const orbNow = Math.abs(deltaNow - aspectRef.angleDeg);
        if (orbNow > maxAllowedOrb) {
          continue;
        }
        const orbLater = Math.abs(deltaLater - aspectRef.angleDeg);
        const motionState: AspectMotionState = orbLater < orbNow ? 'APPLYING' : 'SEPARATING';
        const tightnessFactor = Number(Math.max(0.25, 1 - orbNow / maxAllowedOrb).toFixed(4));
        const impactScore = getAspectImpact(
          transitBody,
          aspectRef.aspectType,
          aspectRef.baseScoreWeight,
          tightnessFactor,
          motionState
        );

        const isDscDirectActivation =
          natal.targetId === 'Ascendant' &&
          (aspectRef.aspectType === 'OPPOSITION' || aspectRef.aspectType === 'SQUARE') &&
          orbNow <= 3.0;
        const isHiddenHouseActivation =
          (natal.houseNumber === 7 || natal.houseNumber === 12) &&
          (aspectRef.aspectType === 'CONJUNCTION' ||
            aspectRef.aspectType === 'SQUARE' ||
            aspectRef.aspectType === 'OPPOSITION') &&
          orbNow <= 3.0;
        const activatesMcPublic = natal.targetId === 'MC' && orbNow <= 3.0;

        aspects.push({
          transitBody,
          transitSign: tPos.zodiacSign,
          natalTarget: natal.targetId,
          natalSign: natal.sign,
          natalHouse: natal.houseNumber,
          aspectType: aspectRef.aspectType,
          angleDeg: aspectRef.angleDeg,
          orbDeg: Number(orbNow.toFixed(2)),
          maxAllowedOrb,
          tightnessFactor,
          motionState,
          impactScore,
          isPersonalTarget: PERSONAL_NATAL_TARGETS.has(natal.targetId),
          activatesDscHidden: isDscDirectActivation || isHiddenHouseActivation,
          activatesMcPublic
        });
      }
    }
  }

  return aspects.sort((a, b) => Math.abs(b.impactScore) - Math.abs(a.impactScore));
}

export function getSignElement(sign: ZodiacSignId) {
  return ZODIAC_SIGN_BY_CODE[sign].element;
}
