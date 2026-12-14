import * as Astronomy from 'astronomy-engine';
import { CHALDEAN_SEQUENCE, PLANETARY_DAYS } from '../data/reference-data.js';
import {
  DEFAULT_OBSERVER,
  addDaysToCivilDate,
  civilToUtcMs,
  getWeekday,
  utcMsToLocalTimeStr
} from '../time/civil-date.js';
import type {
  CivilDate,
  ClassicalPlanetId,
  ObserverLocation,
  PlanetaryHourSlot,
  PlanetaryHoursSchedule
} from '../types/index.js';

export function getPlanetaryDayRuler(date: CivilDate): ClassicalPlanetId {
  const weekday = getWeekday(date);
  return PLANETARY_DAYS[weekday]!.rulerPlanet;
}

export function computePlanetaryHours(
  date: CivilDate,
  observerLoc: ObserverLocation = DEFAULT_OBSERVER
): PlanetaryHoursSchedule {
  const { latitude, longitude, tzOffsetMin } = observerLoc;
  const planetaryDayRuler = getPlanetaryDayRuler(date);

  const dayStartUtcMs = civilToUtcMs(date, { hour: 0, minute: 0, second: 0 }, tzOffsetMin);
  const nextDate = addDaysToCivilDate(date, 1);
  const nextDayStartUtcMs = civilToUtcMs(
    nextDate,
    { hour: 0, minute: 0, second: 0 },
    tzOffsetMin
  );

  const observer = new Astronomy.Observer(latitude, longitude, 0);

  const srTodayRaw = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    +1,
    Astronomy.MakeTime(new Date(dayStartUtcMs)),
    2
  );
  const srTodayUtcMs = srTodayRaw
    ? srTodayRaw.date.getTime()
    : civilToUtcMs(date, { hour: 6, minute: 0, second: 0 }, tzOffsetMin);

  const ssTodayRaw = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    -1,
    Astronomy.MakeTime(new Date(srTodayUtcMs)),
    2
  );
  const ssTodayUtcMs = ssTodayRaw
    ? ssTodayRaw.date.getTime()
    : civilToUtcMs(date, { hour: 18, minute: 0, second: 0 }, tzOffsetMin);

  const srTomorrowRaw = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    +1,
    Astronomy.MakeTime(new Date(Math.max(ssTodayUtcMs, nextDayStartUtcMs - 43_200_000))),
    2
  );
  const srTomorrowUtcMs = srTomorrowRaw
    ? srTomorrowRaw.date.getTime()
    : civilToUtcMs(nextDate, { hour: 6, minute: 0, second: 0 }, tzOffsetMin);

  const dayDurationMs = ssTodayUtcMs - srTodayUtcMs;
  const nightDurationMs = srTomorrowUtcMs - ssTodayUtcMs;
  const dayHourMs = dayDurationMs / 12;
  const nightHourMs = nightDurationMs / 12;

  const startIdx = CHALDEAN_SEQUENCE.indexOf(planetaryDayRuler);
  const slots: PlanetaryHourSlot[] = [];

  for (let i = 0; i < 24; i += 1) {
    const ruler = CHALDEAN_SEQUENCE[(startIdx + i) % 7]!;
    const period: 'DAY' | 'NIGHT' = i < 12 ? 'DAY' : 'NIGHT';
    const startUtcMs =
      period === 'DAY' ? srTodayUtcMs + i * dayHourMs : ssTodayUtcMs + (i - 12) * nightHourMs;
    const endUtcMs =
      period === 'DAY'
        ? srTodayUtcMs + (i + 1) * dayHourMs
        : ssTodayUtcMs + (i - 11) * nightHourMs;

    slots.push({
      hourNumber: i + 1,
      period,
      ruler,
      startUtcMs: Math.round(startUtcMs),
      endUtcMs: Math.round(endUtcMs),
      startLocal: utcMsToLocalTimeStr(startUtcMs, tzOffsetMin),
      endLocal: utcMsToLocalTimeStr(endUtcMs, tzOffsetMin)
    });
  }

  return {
    planetaryDayRuler,
    sunriseLocal: utcMsToLocalTimeStr(srTodayUtcMs, tzOffsetMin),
    sunsetLocal: utcMsToLocalTimeStr(ssTodayUtcMs, tzOffsetMin),
    nextSunriseLocal: utcMsToLocalTimeStr(srTomorrowUtcMs, tzOffsetMin),
    sunriseUtcMs: Math.round(srTodayUtcMs),
    sunsetUtcMs: Math.round(ssTodayUtcMs),
    nextSunriseUtcMs: Math.round(srTomorrowUtcMs),
    daylightMinutes: Math.round(dayDurationMs / 60_000),
    dayHourMinutes: Number((dayHourMs / 60_000).toFixed(2)),
    nightHourMinutes: Number((nightHourMs / 60_000).toFixed(2)),
    slots
  };
}
