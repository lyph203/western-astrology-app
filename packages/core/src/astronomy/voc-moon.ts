import * as Astronomy from 'astronomy-engine';
import { ZODIAC_SIGNS } from '../data/reference-data.js';
import {
  addDaysToCivilDate,
  civilToUtcMs,
  formatIsoDate,
  utcMsToCivilDate,
  utcMsToLocalTimeStr
} from '../time/civil-date.js';
import type {
  CivilDate,
  ClassicalPlanetId,
  MajorAspectType,
  MoonVocNextAspect,
  MoonVocStatus,
  MoonVocWindow
} from '../types/index.js';
import {
  getBodyEclipticPosition,
  getZodiacSignIndex,
  norm360,
  shortestSignedDeltaDeg
} from './ecliptic.js';

const VOC_TARGET_PLANETS: readonly ClassicalPlanetId[] = [
  'Sun',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn'
];

interface AspectOffsetDef {
  readonly offsetDeg: number;
  readonly aspectType: MajorAspectType;
}

const ASPECT_OFFSETS: readonly AspectOffsetDef[] = [
  { offsetDeg: 0, aspectType: 'CONJUNCTION' },
  { offsetDeg: 60, aspectType: 'SEXTILE' },
  { offsetDeg: -60, aspectType: 'SEXTILE' },
  { offsetDeg: 90, aspectType: 'SQUARE' },
  { offsetDeg: -90, aspectType: 'SQUARE' },
  { offsetDeg: 120, aspectType: 'TRINE' },
  { offsetDeg: -120, aspectType: 'TRINE' },
  { offsetDeg: 180, aspectType: 'OPPOSITION' }
];

const HOUR_MS = 3_600_000;
const COARSE_PLANET_STEP_MS = 6 * HOUR_MS; // 6 hours for slow planet interpolation
const MAX_VOC_SCAN_HOURS = 72;

interface SampleSnapshot {
  readonly utcMs: number;
  readonly moonLon: number;
  readonly planetLons: readonly number[];
}

function getMoonLonAt(utcMs: number): number {
  return getBodyEclipticPosition('Moon', Astronomy.MakeTime(new Date(utcMs))).elonDeg;
}

function getPlanetLonAt(planet: ClassicalPlanetId, utcMs: number): number {
  return getBodyEclipticPosition(planet, Astronomy.MakeTime(new Date(utcMs))).elonDeg;
}

function takeSnapshot(utcMs: number): SampleSnapshot {
  const t = Astronomy.MakeTime(new Date(utcMs));
  const moonLon = getBodyEclipticPosition('Moon', t).elonDeg;
  const planetLons = VOC_TARGET_PLANETS.map((p) => getBodyEclipticPosition(p, t).elonDeg);
  return { utcMs, moonLon, planetLons };
}

function interpolateCrossingTime(
  t0: number,
  t1: number,
  val0: number,
  val1: number
): number {
  const denom = val0 - val1;
  if (Math.abs(denom) < 1e-12) {
    return t0;
  }
  const frac = Math.min(1, Math.max(0, val0 / denom));
  return Math.round(t0 + frac * (t1 - t0));
}

function refineIngressExact(
  t0: number,
  t1: number,
  currentSignIndex: number
): number {
  const boundaryDeg = ((currentSignIndex + 1) % 12) * 30;
  let lo = t0;
  let hi = t1;
  let dLo = shortestSignedDeltaDeg(getMoonLonAt(lo), boundaryDeg);
  let dHi = shortestSignedDeltaDeg(getMoonLonAt(hi), boundaryDeg);

  for (let i = 0; i < 4; i += 1) {
    const mid = Math.round((lo + hi) / 2);
    const dMid = shortestSignedDeltaDeg(getMoonLonAt(mid), boundaryDeg);
    if (dLo * dMid <= 0) {
      hi = mid;
      dHi = dMid;
    } else {
      lo = mid;
      dLo = dMid;
    }
  }
  return interpolateCrossingTime(lo, hi, dLo, dHi);
}

function refineAspectExact(
  t0: number,
  t1: number,
  planet: ClassicalPlanetId,
  offsetDeg: number
): number {
  let lo = t0;
  let hi = t1;
  const evalDiff = (ms: number) => {
    const t = Astronomy.MakeTime(new Date(ms));
    const mLon = getBodyEclipticPosition('Moon', t).elonDeg;
    const pLon = getBodyEclipticPosition(planet, t).elonDeg;
    return shortestSignedDeltaDeg(mLon, norm360(pLon + offsetDeg));
  };

  let dLo = evalDiff(lo);
  let dHi = evalDiff(hi);
  for (let i = 0; i < 3; i += 1) {
    const mid = Math.round((lo + hi) / 2);
    const dMid = evalDiff(mid);
    if (dLo * dMid <= 0) {
      hi = mid;
      dHi = dMid;
    } else {
      lo = mid;
      dLo = dMid;
    }
  }
  return interpolateCrossingTime(lo, hi, dLo, dHi);
}

interface AspectCrossing {
  readonly planet: ClassicalPlanetId;
  readonly aspectType: MajorAspectType;
  readonly exactUtcMs: number;
}

function findEarliestAspectBetween(
  prev: SampleSnapshot,
  cur: SampleSnapshot,
  refine: boolean
): AspectCrossing | null {
  let earliest: AspectCrossing | null = null;
  for (let pIdx = 0; pIdx < VOC_TARGET_PLANETS.length; pIdx += 1) {
    const planet = VOC_TARGET_PLANETS[pIdx]!;
    const prevP = prev.planetLons[pIdx]!;
    const curP = cur.planetLons[pIdx]!;

    for (const def of ASPECT_OFFSETS) {
      const targetPrev = norm360(prevP + def.offsetDeg);
      const targetCur = norm360(curP + def.offsetDeg);
      const diffPrev = shortestSignedDeltaDeg(prev.moonLon, targetPrev);
      const diffCur = shortestSignedDeltaDeg(cur.moonLon, targetCur);

      if (Math.abs(diffCur - diffPrev) < 5 && diffPrev * diffCur <= 0) {
        const exactUtcMs = refine
          ? refineAspectExact(prev.utcMs, cur.utcMs, planet, def.offsetDeg)
          : interpolateCrossingTime(prev.utcMs, cur.utcMs, diffPrev, diffCur);
        if (earliest === null || exactUtcMs < earliest.exactUtcMs) {
          earliest = {
            planet,
            aspectType: def.aspectType,
            exactUtcMs
          };
        }
      }
    }
  }
  return earliest;
}

function findLatestAspectBetween(
  prev: SampleSnapshot,
  cur: SampleSnapshot,
  maxUtcMs: number
): number | null {
  let latest: number | null = null;
  for (let pIdx = 0; pIdx < VOC_TARGET_PLANETS.length; pIdx += 1) {
    const planet = VOC_TARGET_PLANETS[pIdx]!;
    const prevP = prev.planetLons[pIdx]!;
    const curP = cur.planetLons[pIdx]!;

    for (const def of ASPECT_OFFSETS) {
      const targetPrev = norm360(prevP + def.offsetDeg);
      const targetCur = norm360(curP + def.offsetDeg);
      const diffPrev = shortestSignedDeltaDeg(prev.moonLon, targetPrev);
      const diffCur = shortestSignedDeltaDeg(cur.moonLon, targetCur);

      if (Math.abs(diffCur - diffPrev) < 5 && diffPrev * diffCur <= 0) {
        const exactUtcMs = refineAspectExact(prev.utcMs, cur.utcMs, planet, def.offsetDeg);
        if (exactUtcMs < maxUtcMs && (latest === null || exactUtcMs > latest)) {
          latest = exactUtcMs;
        }
      }
    }
  }
  return latest;
}

export function computeMoonVocStatus(
  utcMs: number,
  tzOffsetMin: number
): MoonVocStatus {
  let prev = takeSnapshot(utcMs);
  const currentSignIndex = getZodiacSignIndex(prev.moonLon);
  const nextSignIndex = (currentSignIndex + 1) % 12;
  const sign = ZODIAC_SIGNS[currentSignIndex]!.signId;
  const nextSign = ZODIAC_SIGNS[nextSignIndex]!.signId;

  let foundFirstAspect: MoonVocNextAspect | null = null;
  let ingressUtcMs: number | null = null;

  for (let step = 1; step <= MAX_VOC_SCAN_HOURS; step += 1) {
    const cur = takeSnapshot(utcMs + step * HOUR_MS);
    const curSignIdx = getZodiacSignIndex(cur.moonLon);
    const aspect = findEarliestAspectBetween(prev, cur, true);

    if (curSignIdx !== currentSignIndex) {
      ingressUtcMs = refineIngressExact(prev.utcMs, cur.utcMs, currentSignIndex);
      if (foundFirstAspect === null && aspect !== null && aspect.exactUtcMs < ingressUtcMs) {
        foundFirstAspect = {
          planet: aspect.planet,
          aspectType: aspect.aspectType,
          exactUtcMs: aspect.exactUtcMs,
          exactLocal: utcMsToLocalTimeStr(aspect.exactUtcMs, tzOffsetMin)
        };
      }
      break;
    }

    if (foundFirstAspect === null && aspect !== null) {
      foundFirstAspect = {
        planet: aspect.planet,
        aspectType: aspect.aspectType,
        exactUtcMs: aspect.exactUtcMs,
        exactLocal: utcMsToLocalTimeStr(aspect.exactUtcMs, tzOffsetMin)
      };
      // Still need ingress time for nextSignIngressLocal, fast-forward Moon only
      let mPrevMs = cur.utcMs;
      for (let mStep = step + 1; mStep <= MAX_VOC_SCAN_HOURS; mStep += 1) {
        const mCurMs = utcMs + mStep * HOUR_MS;
        const mCurLon = getMoonLonAt(mCurMs);
        if (getZodiacSignIndex(mCurLon) !== currentSignIndex) {
          ingressUtcMs = refineIngressExact(mPrevMs, mCurMs, currentSignIndex);
          break;
        }
        mPrevMs = mCurMs;
      }
      break;
    }

    prev = cur;
  }

  const finalIngressMs = ingressUtcMs ?? utcMs + MAX_VOC_SCAN_HOURS * HOUR_MS;

  return {
    isVoc: foundFirstAspect === null,
    signIndex: currentSignIndex,
    sign,
    nextSign,
    nextSignIngressUtcMs: finalIngressMs,
    nextSignIngressLocal: utcMsToLocalTimeStr(finalIngressMs, tzOffsetMin),
    nextAspect: foundFirstAspect
  };
}

interface RawVocSpan {
  readonly startUtcMs: number;
  readonly endUtcMs: number;
  readonly signIndex: number;
  readonly nextSignIndex: number;
}

function buildInterpolatedSnapshots(
  scanStartUtcMs: number,
  scanEndUtcMs: number
): SampleSnapshot[] {
  const totalMs = scanEndUtcMs - scanStartUtcMs;
  const coarseCount = Math.ceil(totalMs / COARSE_PLANET_STEP_MS) + 1;
  const coarsePlanets: number[][] = [];

  for (let i = 0; i <= coarseCount; i += 1) {
    const ms = scanStartUtcMs + i * COARSE_PLANET_STEP_MS;
    const t = Astronomy.MakeTime(new Date(ms));
    coarsePlanets.push(VOC_TARGET_PLANETS.map((p) => getBodyEclipticPosition(p, t).elonDeg));
  }

  const hourSteps = Math.ceil(totalMs / HOUR_MS);
  const snapshots: SampleSnapshot[] = [];

  for (let h = 0; h <= hourSteps; h += 1) {
    const ms = scanStartUtcMs + h * HOUR_MS;
    const moonLon = getMoonLonAt(ms);
    const coarseIdx = Math.floor((h * HOUR_MS) / COARSE_PLANET_STEP_MS);
    const frac = ((h * HOUR_MS) % COARSE_PLANET_STEP_MS) / COARSE_PLANET_STEP_MS;
    const c0 = coarsePlanets[coarseIdx]!;
    const c1 = coarsePlanets[Math.min(coarseIdx + 1, coarsePlanets.length - 1)]!;
    const planetLons = VOC_TARGET_PLANETS.map((_, pIdx) => {
      const a = c0[pIdx]!;
      const b = c1[pIdx]!;
      return norm360(a + frac * shortestSignedDeltaDeg(b, a));
    });
    snapshots.push({ utcMs: ms, moonLon, planetLons });
  }

  return snapshots;
}

export function scanVocSpansInUtcRange(
  rangeStartUtcMs: number,
  rangeEndUtcMs: number
): RawVocSpan[] {
  const scanStartUtcMs = rangeStartUtcMs - 3 * 86_400_000;
  const scanEndUtcMs = rangeEndUtcMs + 3 * 86_400_000;
  const snapshots = buildInterpolatedSnapshots(scanStartUtcMs, scanEndUtcMs);

  let prev = snapshots[0]!;
  let lastAspectUtcMs: number = scanStartUtcMs;
  const spans: RawVocSpan[] = [];

  for (let i = 1; i < snapshots.length; i += 1) {
    const cur = snapshots[i]!;
    const prevSignIdx = getZodiacSignIndex(prev.moonLon);
    const curSignIdx = getZodiacSignIndex(cur.moonLon);

    if (curSignIdx !== prevSignIdx) {
      const ingressUtcMs = refineIngressExact(prev.utcMs, cur.utcMs, prevSignIdx);
      const beforeIngress = findLatestAspectBetween(prev, cur, ingressUtcMs);
      if (beforeIngress !== null) {
        lastAspectUtcMs = beforeIngress;
      }

      if (ingressUtcMs > lastAspectUtcMs) {
        spans.push({
          startUtcMs: lastAspectUtcMs,
          endUtcMs: ingressUtcMs,
          signIndex: prevSignIdx,
          nextSignIndex: curSignIdx
        });
      }

      const afterIngress = findEarliestAspectBetween(prev, cur, true);
      lastAspectUtcMs =
        afterIngress !== null && afterIngress.exactUtcMs >= ingressUtcMs
          ? afterIngress.exactUtcMs
          : ingressUtcMs;
    } else {
      const aspect = findEarliestAspectBetween(prev, cur, true);
      if (aspect !== null) {
        lastAspectUtcMs = aspect.exactUtcMs;
      }
    }

    prev = cur;
  }

  return spans;
}

export function sliceVocWindowsForDay(
  date: CivilDate,
  tzOffsetMin: number,
  spans: readonly RawVocSpan[]
): MoonVocWindow[] {
  const dayStartUtcMs = civilToUtcMs(date, { hour: 0, minute: 0, second: 0 }, tzOffsetMin);
  const dayEndUtcMs = dayStartUtcMs + 86_400_000;
  const windows: MoonVocWindow[] = [];

  for (const span of spans) {
    if (span.endUtcMs <= dayStartUtcMs || span.startUtcMs >= dayEndUtcMs) {
      continue;
    }
    const clippedStart = Math.max(span.startUtcMs, dayStartUtcMs);
    const clippedEnd = Math.min(span.endUtcMs, dayEndUtcMs);
    const sign = ZODIAC_SIGNS[span.signIndex]!.signId;
    const nextSign = ZODIAC_SIGNS[span.nextSignIndex]!.signId;
    const endLocal =
      clippedEnd === dayEndUtcMs ? '24:00:00' : utcMsToLocalTimeStr(clippedEnd, tzOffsetMin);

    windows.push({
      startLocal: utcMsToLocalTimeStr(clippedStart, tzOffsetMin),
      endLocal,
      startUtcMs: clippedStart,
      endUtcMs: clippedEnd,
      sign,
      nextSign,
      nextSignIngressLocal: utcMsToLocalTimeStr(span.endUtcMs, tzOffsetMin)
    });
  }

  return windows;
}

export function computeMoonVocWindowsForDay(
  date: CivilDate,
  tzOffsetMin: number
): MoonVocWindow[] {
  const dayStartUtcMs = civilToUtcMs(date, { hour: 0, minute: 0, second: 0 }, tzOffsetMin);
  const dayEndUtcMs = dayStartUtcMs + 86_400_000;
  const spans = scanVocSpansInUtcRange(dayStartUtcMs, dayEndUtcMs);
  return sliceVocWindowsForDay(date, tzOffsetMin, spans);
}

/**
 * Year-Sweep VoC Moon batch generator per 08-ETL-AND-SCHEDULER-SPEC.md §3.
 * Pre-computes VoC Moon windows keyed by ISO date 'YYYY-MM-DD' for an entire calendar year.
 */
export function computeYearSweepVocWindows(
  year: number,
  tzOffsetMin: number
): Record<string, readonly MoonVocWindow[]> {
  const jan1: CivilDate = { year, month: 1, day: 1 };
  const dec31: CivilDate = { year, month: 12, day: 31 };
  const rangeStartUtcMs = civilToUtcMs(jan1, { hour: 0, minute: 0, second: 0 }, tzOffsetMin);
  const rangeEndUtcMs =
    civilToUtcMs(dec31, { hour: 0, minute: 0, second: 0 }, tzOffsetMin) + 86_400_000;

  const spans = scanVocSpansInUtcRange(rangeStartUtcMs, rangeEndUtcMs);
  const result: Record<string, readonly MoonVocWindow[]> = {};

  let cursor = jan1;
  while (cursor.year === year) {
    const iso = formatIsoDate(cursor);
    result[iso] = sliceVocWindowsForDay(cursor, tzOffsetMin, spans);
    cursor = addDaysToCivilDate(cursor, 1);
  }

  return result;
}

export function isUtcMsInVocWindows(utcMs: number, windows: readonly MoonVocWindow[]): boolean {
  for (const w of windows) {
    if (utcMs >= w.startUtcMs && utcMs < w.endUtcMs) {
      return true;
    }
  }
  return false;
}

export function dateKeyFromUtcMs(utcMs: number, tzOffsetMin: number): string {
  return formatIsoDate(utcMsToCivilDate(utcMs, tzOffsetMin));
}

export { getPlanetLonAt };
