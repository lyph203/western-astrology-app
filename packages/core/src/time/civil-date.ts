import type { CivilDate, CivilTime, ObserverLocation } from '../types/index.js';

export const ENGINE_VERSION = '1.0.0' as const;
export const SUPPORTED_MIN_DATE = '1900-01-01' as const;
export const SUPPORTED_MAX_DATE = '2100-12-31' as const;

export const DEFAULT_OBSERVER: ObserverLocation = {
  latitude: 21.0285,
  longitude: 105.8542,
  tzOffsetMin: 420
} as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function civilToUtcMs(d: CivilDate, t: CivilTime, tzOffsetMin: number): number {
  return Date.UTC(d.year, d.month - 1, d.day, t.hour, t.minute, t.second) - tzOffsetMin * 60_000;
}

export function utcMsToCivilDate(utcMs: number, tzOffsetMin: number): CivilDate {
  const shifted = new Date(utcMs + tzOffsetMin * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate()
  };
}

export function utcMsToLocalTimeStr(utcMs: number, tzOffsetMin: number): string {
  const shifted = new Date(utcMs + tzOffsetMin * 60_000);
  return `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}:${pad2(shifted.getUTCSeconds())}`;
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function getWeekday(d: CivilDate): number {
  return new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay();
}

export function formatIsoDate(d: CivilDate): string {
  return `${pad4(d.year)}-${pad2(d.month)}-${pad2(d.day)}`;
}

export function isValidGregorianDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() + 1 === month &&
    dt.getUTCDate() === day
  );
}

export function parseIsoDate(iso: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    throw new Error(`Invalid ISO date format: ${iso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidGregorianDate(year, month, day)) {
    throw new Error(`Invalid Gregorian calendar date: ${iso}`);
  }
  return { year, month, day };
}

export function parseIsoTime(iso: string): CivilTime {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(iso);
  if (!match) {
    throw new Error(`Invalid ISO time format: ${iso}`);
  }
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
    second: match[3] !== undefined ? Number(match[3]) : 0
  };
}

export function addDaysToCivilDate(d: CivilDate, days: number): CivilDate {
  const ms = Date.UTC(d.year, d.month - 1, d.day + days);
  const dt = new Date(ms);
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate()
  };
}

export function enumerateCivilDates(start: CivilDate, end: CivilDate): CivilDate[] {
  const startMs = Date.UTC(start.year, start.month - 1, start.day);
  const endMs = Date.UTC(end.year, end.month - 1, end.day);
  if (endMs < startMs) {
    throw new Error('endDate must be >= startDate');
  }
  const result: CivilDate[] = [];
  for (let ms = startMs; ms <= endMs; ms += 86_400_000) {
    const dt = new Date(ms);
    result.push({
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth() + 1,
      day: dt.getUTCDate()
    });
  }
  return result;
}
