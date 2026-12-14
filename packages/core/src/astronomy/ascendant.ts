import * as Astronomy from 'astronomy-engine';
import { ALL_BODIES, ZODIAC_SIGNS } from '../data/reference-data.js';
import { ENGINE_VERSION, civilToUtcMs } from '../time/civil-date.js';
import type {
  AnglePoint,
  CelestialBodyId,
  FourAnglesResult,
  NatalChartResult,
  WesternBirthInput,
  WholeSignHousePlacement
} from '../types/index.js';
import { computeAllPlanets, formatEclipticAngle, norm360 } from './ecliptic.js';

function toAnglePoint(deg: number): AnglePoint {
  const formatted = formatEclipticAngle(deg);
  return {
    deg: formatted.elonDeg,
    signIndex: formatted.signIndex,
    sign: formatted.zodiacSign,
    degreeInSign: formatted.degreeInSign
  };
}

export function computeFourAngles(
  t: Astronomy.AstroTime,
  latitudeDeg: number,
  longitudeDeg: number
): FourAnglesResult {
  if (Math.abs(latitudeDeg) > 66.0) {
    throw new Error(`Latitude ${latitudeDeg} outside supported [-66, 66] domain`);
  }
  const gmstHours = Astronomy.SiderealTime(t);
  const rawLstDeg = Number(norm360(gmstHours * 15 + longitudeDeg).toFixed(4));
  const lstDeg = rawLstDeg >= 360 ? 0 : rawLstDeg;
  const epsDeg = Astronomy.e_tilt(t).tobl;

  const lstRad = (lstDeg * Math.PI) / 180;
  const epsRad = (epsDeg * Math.PI) / 180;
  const latRad = (latitudeDeg * Math.PI) / 180;

  const ascRad = Math.atan2(
    Math.cos(lstRad),
    -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
  );
  const mcRad = Math.atan2(Math.sin(lstRad), Math.cos(lstRad) * Math.cos(epsRad));

  const ascDeg = norm360((ascRad * 180) / Math.PI);
  const mcDeg = norm360((mcRad * 180) / Math.PI);

  return {
    lstDeg,
    ascendant: toAnglePoint(ascDeg),
    descendant: toAnglePoint(ascDeg + 180),
    mc: toAnglePoint(mcDeg),
    ic: toAnglePoint(mcDeg + 180)
  };
}

export function buildWholeSignHouses(
  ascSignIndex: number,
  planets: Readonly<Record<CelestialBodyId, { readonly houseNumber?: number | null }>>
): WholeSignHousePlacement[] {
  const houses: WholeSignHousePlacement[] = [];
  for (let h = 1; h <= 12; h += 1) {
    const signIndex = (ascSignIndex + h - 1) % 12;
    const signRef = ZODIAC_SIGNS[signIndex]!;
    const housePlanets = ALL_BODIES.filter((body) => planets[body].houseNumber === h);
    houses.push({
      houseNumber: h,
      signIndex,
      sign: signRef.signId,
      ruler: signRef.classicalRuler,
      planets: housePlanets
    });
  }
  return houses;
}

export function computeNatalChart(input: WesternBirthInput): NatalChartResult {
  const hasFullCoordsAndTime =
    input.birthTime !== null &&
    input.latitude !== null &&
    input.latitude !== undefined &&
    input.longitude !== null &&
    input.longitude !== undefined &&
    Math.abs(input.latitude) <= 66.0;

  const effectiveTime = input.birthTime ?? { hour: 12, minute: 0, second: 0 };
  const utcMs = civilToUtcMs(input.birthDate, effectiveTime, input.timezoneOffsetMinutes);
  const astroTime = Astronomy.MakeTime(new Date(utcMs));

  if (hasFullCoordsAndTime) {
    const angles = computeFourAngles(astroTime, input.latitude!, input.longitude!);
    const ascSignIndex = angles.ascendant.signIndex;
    const ascSignRef = ZODIAC_SIGNS[ascSignIndex]!;
    const planets = computeAllPlanets(astroTime, ascSignIndex);
    const houses = buildWholeSignHouses(ascSignIndex, planets);

    return {
      engineVersion: ENGINE_VERSION,
      birthUtcIso: new Date(utcMs).toISOString(),
      astrologyConfidence: 'FULL_NATAL_CHART',
      sunSign: planets.Sun.zodiacSign,
      moonSign: planets.Moon.zodiacSign,
      ascendant: angles.ascendant,
      descendant: angles.descendant,
      mc: angles.mc,
      ic: angles.ic,
      chartRuler: ascSignRef.classicalRuler,
      modernChartCoRuler: ascSignRef.modernCoRuler,
      planets,
      houses
    };
  }

  const planets = computeAllPlanets(astroTime, null);
  const sunSignRef = ZODIAC_SIGNS[planets.Sun.signIndex]!;

  return {
    engineVersion: ENGINE_VERSION,
    birthUtcIso: new Date(utcMs).toISOString(),
    astrologyConfidence: 'PARTIAL_NO_BIRTH_TIME',
    sunSign: planets.Sun.zodiacSign,
    moonSign: planets.Moon.zodiacSign,
    ascendant: null,
    descendant: null,
    mc: null,
    ic: null,
    chartRuler: sunSignRef.classicalRuler,
    modernChartCoRuler: sunSignRef.modernCoRuler,
    planets,
    houses: null
  };
}
