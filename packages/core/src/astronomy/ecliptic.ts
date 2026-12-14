import * as Astronomy from 'astronomy-engine';
import { ALL_BODIES, PLANETS, ZODIAC_SIGNS } from '../data/reference-data.js';
import type {
  CelestialBodyId,
  EssentialDignity,
  MoonPhaseInfo,
  MoonPhaseName,
  PlanetPosition,
  ZodiacSignId
} from '../types/index.js';

export function norm360(deg: number): number {
  const r = ((deg % 360) + 360) % 360;
  return r >= 360 ? 0 : r;
}

export interface FormattedEclipticAngle {
  readonly elonDeg: number;
  readonly signIndex: number;
  readonly zodiacSign: ZodiacSignId;
  readonly degreeInSign: number;
}

export function formatEclipticAngle(deg: number): FormattedEclipticAngle {
  const raw = norm360(deg);
  const signIndex = Math.floor(raw / 30) % 12;
  const signStart = signIndex * 30;
  const signEnd = signStart + 30;
  const maxElon = Number((signEnd - 0.0001).toFixed(4));
  const roundedElon = Number(raw.toFixed(4));
  const elonDeg = roundedElon >= signEnd ? maxElon : roundedElon;
  const roundedDegInSign = Number((raw - signStart).toFixed(2));
  const degreeInSign = roundedDegInSign >= 30 ? 29.99 : roundedDegInSign;

  return {
    elonDeg,
    signIndex,
    zodiacSign: ZODIAC_SIGNS[signIndex]!.signId,
    degreeInSign
  };
}

export function shortestSignedDeltaDeg(nextDeg: number, prevDeg: number): number {
  let d = nextDeg - prevDeg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export function getZodiacSignIndex(elonDeg: number): number {
  return Math.floor(norm360(elonDeg) / 30) % 12;
}

export function getZodiacSignCode(elonDeg: number): ZodiacSignId {
  const idx = getZodiacSignIndex(elonDeg);
  return ZODIAC_SIGNS[idx]!.signId;
}

export function getEssentialDignity(body: CelestialBodyId, sign: ZodiacSignId): EssentialDignity {
  const ref = PLANETS[body];
  if (ref.domicileSigns.includes(sign)) {
    return 'DOMICILE';
  }
  if (ref.exaltationSign === sign) {
    return 'EXALTATION';
  }
  if (ref.detrimentSigns.includes(sign)) {
    return 'DETRIMENT';
  }
  if (ref.fallSign === sign) {
    return 'FALL';
  }
  return 'PEREGRINE';
}

export interface RawEclipticCoords {
  readonly elonDeg: number;
  readonly elatDeg: number;
  readonly distanceAu: number;
}

export function getBodyEclipticPosition(
  body: CelestialBodyId,
  t: Astronomy.AstroTime
): RawEclipticCoords {
  if (body === 'Sun') {
    const pos = Astronomy.SunPosition(t);
    const vec = Astronomy.GeoVector(Astronomy.Body.Sun, t, true);
    return {
      elonDeg: norm360(pos.elon),
      elatDeg: pos.elat ?? 0,
      distanceAu: vec.Length()
    };
  }
  if (body === 'Moon') {
    const gm = Astronomy.EclipticGeoMoon(t);
    return {
      elonDeg: norm360(gm.lon),
      elatDeg: gm.lat,
      distanceAu: gm.dist
    };
  }
  const vec = Astronomy.GeoVector(body as Astronomy.Body, t, true);
  const ecl = Astronomy.Ecliptic(vec);
  return {
    elonDeg: norm360(ecl.elon),
    elatDeg: ecl.elat,
    distanceAu: vec.Length()
  };
}

export function getDailySpeedDeg(body: CelestialBodyId, t: Astronomy.AstroTime): number {
  const baseMs = t.date.getTime();
  const tMinus12h = Astronomy.MakeTime(new Date(baseMs - 43_200_000));
  const tPlus12h = Astronomy.MakeTime(new Date(baseMs + 43_200_000));
  const nextLon = getBodyEclipticPosition(body, tPlus12h).elonDeg;
  const prevLon = getBodyEclipticPosition(body, tMinus12h).elonDeg;
  return Number(shortestSignedDeltaDeg(nextLon, prevLon).toFixed(4));
}

export function computePlanetPosition(
  body: CelestialBodyId,
  t: Astronomy.AstroTime,
  houseNumber: number | null = null
): PlanetPosition {
  const raw = getBodyEclipticPosition(body, t);
  const formatted = formatEclipticAngle(raw.elonDeg);
  const dailySpeedDeg = getDailySpeedDeg(body, t);
  const isRetrograde = body !== 'Sun' && body !== 'Moon' && dailySpeedDeg < 0;
  const dignity = getEssentialDignity(body, formatted.zodiacSign);

  return {
    body,
    elonDeg: formatted.elonDeg,
    elatDeg: Number(raw.elatDeg.toFixed(4)),
    distanceAu: Number(raw.distanceAu.toFixed(6)),
    signIndex: formatted.signIndex,
    zodiacSign: formatted.zodiacSign,
    degreeInSign: formatted.degreeInSign,
    dailySpeedDeg,
    isRetrograde,
    dignity,
    houseNumber
  };
}

export function computeAllPlanets(
  t: Astronomy.AstroTime,
  ascSignIndex: number | null = null
): Record<CelestialBodyId, PlanetPosition> {
  const result = {} as Record<CelestialBodyId, PlanetPosition>;
  for (const body of ALL_BODIES) {
    const pos = computePlanetPosition(body, t, null);
    const houseNumber =
      ascSignIndex !== null ? ((pos.signIndex - ascSignIndex + 12) % 12) + 1 : null;
    result[body] = {
      ...pos,
      houseNumber
    };
  }
  return result;
}

export function getMoonPhaseInfo(t: Astronomy.AstroTime): MoonPhaseInfo {
  const rawAngleDeg = Number(norm360(Astronomy.MoonPhase(t)).toFixed(3));
  const angleDeg = rawAngleDeg >= 360 ? 0 : rawAngleDeg;
  const illum = Astronomy.Illumination(Astronomy.Body.Moon, t);
  const illuminationPct = Number((illum.phase_fraction * 100).toFixed(2));

  let phaseName: MoonPhaseName;
  if (angleDeg < 11.25 || angleDeg >= 348.75) {
    phaseName = 'NEW_MOON';
  } else if (angleDeg < 78.75) {
    phaseName = 'WAXING_CRESCENT';
  } else if (angleDeg < 101.25) {
    phaseName = 'FIRST_QUARTER';
  } else if (angleDeg < 168.75) {
    phaseName = 'WAXING_GIBBOUS';
  } else if (angleDeg < 191.25) {
    phaseName = 'FULL_MOON';
  } else if (angleDeg < 258.75) {
    phaseName = 'WANING_GIBBOUS';
  } else if (angleDeg < 281.25) {
    phaseName = 'LAST_QUARTER';
  } else {
    phaseName = 'WANING_CRESCENT';
  }

  return {
    angleDeg,
    illuminationPct,
    phaseName
  };
}
