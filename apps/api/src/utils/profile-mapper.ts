import {
  DEFAULT_OBSERVER,
  parseIsoDate,
  parseIsoTime,
  type WesternBirthInput
} from '@western-astro/core';
import type { NatalProfileDto } from '@western-astro/db';

export interface ParsedBirthPayload {
  readonly birthDate: string;
  readonly birthTime: string | null;
  readonly fullName: string | null;
  readonly timezoneOffsetMinutes: number;
  readonly latitude: number | null;
  readonly longitude: number | null;
}

export function toCoreBirthInput(payload: ParsedBirthPayload): WesternBirthInput {
  return {
    birthDate: parseIsoDate(payload.birthDate),
    birthTime: payload.birthTime !== null ? parseIsoTime(payload.birthTime) : null,
    fullName: payload.fullName,
    timezoneOffsetMinutes: payload.timezoneOffsetMinutes,
    latitude: payload.latitude,
    longitude: payload.longitude
  };
}

export function profileDtoToCoreBirthInput(profile: NatalProfileDto): WesternBirthInput {
  return {
    birthDate: parseIsoDate(profile.birthDate),
    birthTime: profile.birthTime !== null ? parseIsoTime(profile.birthTime) : null,
    fullName: profile.fullName,
    timezoneOffsetMinutes: profile.timezoneOffsetMin,
    latitude: profile.latitude,
    longitude: profile.longitude
  };
}

export function isHanoiDefaultObserver(lat: number, lon: number, tzOffsetMin: number): boolean {
  return (
    lat === DEFAULT_OBSERVER.latitude &&
    lon === DEFAULT_OBSERVER.longitude &&
    tzOffsetMin === DEFAULT_OBSERVER.tzOffsetMin
  );
}
