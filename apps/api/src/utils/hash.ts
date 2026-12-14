import crypto from 'node:crypto';
import type { WesternBirthInput, WesternDayIntent } from '@western-astro/core';
import { formatIsoDate } from '@western-astro/core';

export interface DailyCacheHashInput {
  readonly birthInput: WesternBirthInput;
  readonly targetDate: string;
  readonly intent: WesternDayIntent;
  readonly observerLat: number;
  readonly observerLon: number;
  readonly observerTzOffsetMinutes: number;
  readonly engineVersion: string;
}

export function computeDailyInputHash(input: DailyCacheHashInput): string {
  const canonical = {
    v: input.engineVersion,
    bd: formatIsoDate(input.birthInput.birthDate),
    bt: input.birthInput.birthTime
      ? `${String(input.birthInput.birthTime.hour).padStart(2, '0')}:${String(input.birthInput.birthTime.minute).padStart(2, '0')}:${String(input.birthInput.birthTime.second).padStart(2, '0')}`
      : null,
    fn: input.birthInput.fullName ?? null,
    btz: input.birthInput.timezoneOffsetMinutes,
    blat: input.birthInput.latitude ?? null,
    blon: input.birthInput.longitude ?? null,
    td: input.targetDate,
    in: input.intent,
    olat: input.observerLat,
    olon: input.observerLon,
    otz: input.observerTzOffsetMinutes
  };

  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}
