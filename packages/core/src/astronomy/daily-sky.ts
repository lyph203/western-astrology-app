import * as Astronomy from 'astronomy-engine';
import { ALL_BODIES } from '../data/reference-data.js';
import { computeUniversalDayNumber } from '../numerology/pythagorean.js';
import {
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  civilToUtcMs,
  formatIsoDate,
  gregorianToJdn
} from '../time/civil-date.js';
import type {
  CelestialBodyId,
  CivilDate,
  DailySkyEphemeris,
  MoonVocWindow,
  ObserverLocation
} from '../types/index.js';
import { computeAllPlanets, getMoonPhaseInfo } from './ecliptic.js';
import { computePlanetaryHours } from './planetary-hours.js';
import {
  computeMoonVocStatus,
  computeMoonVocWindowsForDay,
  isUtcMsInVocWindows
} from './voc-moon.js';

export function computeDailySkyEphemeris(
  date: CivilDate,
  observer: ObserverLocation = DEFAULT_OBSERVER,
  precomputedVocWindows?: readonly MoonVocWindow[]
): DailySkyEphemeris {
  const referenceUtcMs = civilToUtcMs(
    date,
    { hour: 12, minute: 0, second: 0 },
    observer.tzOffsetMin
  );
  const astroTime = Astronomy.MakeTime(new Date(referenceUtcMs));

  const planets = computeAllPlanets(astroTime, null);
  const retrogradePlanets: CelestialBodyId[] = ALL_BODIES.filter(
    (body) => planets[body].isRetrograde
  );

  const hoursSchedule = computePlanetaryHours(date, observer);
  const moonPhase = getMoonPhaseInfo(astroTime);

  const moonVocWindows =
    precomputedVocWindows !== undefined
      ? precomputedVocWindows
      : computeMoonVocWindowsForDay(date, observer.tzOffsetMin);

  const isMoonVocAtNoon =
    precomputedVocWindows !== undefined
      ? isUtcMsInVocWindows(referenceUtcMs, moonVocWindows)
      : computeMoonVocStatus(referenceUtcMs, observer.tzOffsetMin).isVoc;

  const universalDayNumber = computeUniversalDayNumber(date);

  return {
    engineVersion: ENGINE_VERSION,
    gregorianDate: formatIsoDate(date),
    jdn: gregorianToJdn(date.year, date.month, date.day),
    referenceUtc: new Date(referenceUtcMs).toISOString(),
    observer,
    sunriseLocal: hoursSchedule.sunriseLocal,
    sunsetLocal: hoursSchedule.sunsetLocal,
    nextSunriseLocal: hoursSchedule.nextSunriseLocal,
    daylightMinutes: hoursSchedule.daylightMinutes,
    dayHourMinutes: hoursSchedule.dayHourMinutes,
    nightHourMinutes: hoursSchedule.nightHourMinutes,
    planetaryDayRuler: hoursSchedule.planetaryDayRuler,
    planetaryHours: hoursSchedule.slots,
    moonPhaseAngleDeg: moonPhase.angleDeg,
    moonIlluminationPct: moonPhase.illuminationPct,
    moonPhaseName: moonPhase.phaseName,
    isMoonVocAtNoon,
    moonVocWindows,
    retrogradePlanets,
    universalDayNumber,
    planets
  };
}
