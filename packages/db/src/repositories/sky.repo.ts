import { and, count, eq, gte, lte, sql } from 'drizzle-orm';
import type {
  CelestialBodyId,
  ClassicalPlanetId,
  DailySkyEphemeris,
  MoonPhaseName,
  MoonVocWindow,
  PlanetaryHourSlot,
  PlanetPosition
} from '@western-astro/core';
import type { WesternAstroDb } from '../client.js';
import { dailySkyEphemeris } from '../schema.js';

export type DailySkyRow = typeof dailySkyEphemeris.$inferSelect;
export type DailySkyInsert = typeof dailySkyEphemeris.$inferInsert;

export function toDbSkyRow(sky: DailySkyEphemeris): DailySkyInsert {
  return {
    gregorianDate: sky.gregorianDate,
    jdn: sky.jdn,
    referenceUtc: new Date(sky.referenceUtc),
    observerLat: sky.observer.latitude.toFixed(4),
    observerLon: sky.observer.longitude.toFixed(4),
    tzOffsetMin: sky.observer.tzOffsetMin,
    sunriseLocal: sky.sunriseLocal,
    sunsetLocal: sky.sunsetLocal,
    nextSunriseLocal: sky.nextSunriseLocal,
    daylightMinutes: sky.daylightMinutes,
    planetaryDayRuler: sky.planetaryDayRuler,
    planetaryHoursJson: [...sky.planetaryHours],
    moonPhaseAngleDeg: sky.moonPhaseAngleDeg.toFixed(3),
    moonIlluminationPct: sky.moonIlluminationPct.toFixed(2),
    moonPhaseName: sky.moonPhaseName,
    isMoonVocAtNoon: sky.isMoonVocAtNoon,
    moonVocWindowsJson: [...sky.moonVocWindows],
    retrogradePlanets: [...sky.retrogradePlanets],
    planetsJson: sky.planets,
    universalDayNumber: sky.universalDayNumber,
    engineVersion: sky.engineVersion,
    updatedAt: new Date()
  };
}

export function toDailySkyCoreDto(row: DailySkyRow): DailySkyEphemeris {
  const slots = row.planetaryHoursJson as PlanetaryHourSlot[];
  const dayStart = slots[0]?.startUtcMs ?? 0;
  const dayEnd = slots[11]?.endUtcMs ?? 0;
  const nightStart = slots[12]?.startUtcMs ?? 0;
  const nightEnd = slots[23]?.endUtcMs ?? 0;
  const dayHourMinutes =
    dayEnd > dayStart ? Number(((dayEnd - dayStart) / 12 / 60_000).toFixed(2)) : 60;
  const nightHourMinutes =
    nightEnd > nightStart ? Number(((nightEnd - nightStart) / 12 / 60_000).toFixed(2)) : 60;

  return {
    engineVersion: row.engineVersion,
    gregorianDate: row.gregorianDate,
    jdn: row.jdn,
    referenceUtc:
      row.referenceUtc instanceof Date
        ? row.referenceUtc.toISOString()
        : new Date(row.referenceUtc).toISOString(),
    observer: {
      latitude: Number(row.observerLat),
      longitude: Number(row.observerLon),
      tzOffsetMin: row.tzOffsetMin
    },
    sunriseLocal: row.sunriseLocal,
    sunsetLocal: row.sunsetLocal,
    nextSunriseLocal: row.nextSunriseLocal,
    daylightMinutes: row.daylightMinutes,
    dayHourMinutes,
    nightHourMinutes,
    planetaryDayRuler: row.planetaryDayRuler as ClassicalPlanetId,
    planetaryHours: slots,
    moonPhaseAngleDeg: Number(row.moonPhaseAngleDeg),
    moonIlluminationPct: Number(row.moonIlluminationPct),
    moonPhaseName: row.moonPhaseName as MoonPhaseName,
    isMoonVocAtNoon: row.isMoonVocAtNoon,
    moonVocWindows: row.moonVocWindowsJson as MoonVocWindow[],
    retrogradePlanets: row.retrogradePlanets as CelestialBodyId[],
    universalDayNumber: row.universalDayNumber,
    planets: row.planetsJson as Record<CelestialBodyId, PlanetPosition>
  };
}

export async function upsertDailySkyRows(
  db: WesternAstroDb,
  skies: readonly DailySkyEphemeris[],
  batchSize = 100
): Promise<number> {
  if (skies.length === 0) {
    return 0;
  }

  let total = 0;
  for (let i = 0; i < skies.length; i += batchSize) {
    const chunk = skies.slice(i, i + batchSize).map(toDbSkyRow);
    await db
      .insert(dailySkyEphemeris)
      .values(chunk)
      .onConflictDoUpdate({
        target: dailySkyEphemeris.gregorianDate,
        set: {
          jdn: sql`excluded.jdn`,
          referenceUtc: sql`excluded.reference_utc`,
          observerLat: sql`excluded.observer_lat`,
          observerLon: sql`excluded.observer_lon`,
          tzOffsetMin: sql`excluded.tz_offset_min`,
          sunriseLocal: sql`excluded.sunrise_local`,
          sunsetLocal: sql`excluded.sunset_local`,
          nextSunriseLocal: sql`excluded.next_sunrise_local`,
          daylightMinutes: sql`excluded.daylight_minutes`,
          planetaryDayRuler: sql`excluded.planetary_day_ruler`,
          planetaryHoursJson: sql`excluded.planetary_hours_json`,
          moonPhaseAngleDeg: sql`excluded.moon_phase_angle_deg`,
          moonIlluminationPct: sql`excluded.moon_illumination_pct`,
          moonPhaseName: sql`excluded.moon_phase_name`,
          isMoonVocAtNoon: sql`excluded.is_moon_voc_at_noon`,
          moonVocWindowsJson: sql`excluded.moon_voc_windows_json`,
          retrogradePlanets: sql`excluded.retrograde_planets`,
          planetsJson: sql`excluded.planets_json`,
          universalDayNumber: sql`excluded.universal_day_number`,
          engineVersion: sql`excluded.engine_version`,
          updatedAt: sql`NOW()`
        }
      });
    total += chunk.length;
  }

  return total;
}

export async function getDailySkyByDate(
  db: WesternAstroDb,
  gregorianDate: string
): Promise<DailySkyEphemeris | null> {
  const rows = await db
    .select()
    .from(dailySkyEphemeris)
    .where(eq(dailySkyEphemeris.gregorianDate, gregorianDate))
    .limit(1);

  const row = rows[0];
  return row ? toDailySkyCoreDto(row) : null;
}

export async function getDailySkiesInRange(
  db: WesternAstroDb,
  startDate: string,
  endDate: string
): Promise<Record<string, DailySkyEphemeris>> {
  const rows = await db
    .select()
    .from(dailySkyEphemeris)
    .where(
      and(
        gte(dailySkyEphemeris.gregorianDate, startDate),
        lte(dailySkyEphemeris.gregorianDate, endDate)
      )
    );

  const map: Record<string, DailySkyEphemeris> = {};
  for (const row of rows) {
    map[row.gregorianDate] = toDailySkyCoreDto(row);
  }
  return map;
}

export async function countDailySkyRows(db: WesternAstroDb): Promise<number> {
  const rows = await db.select({ value: count() }).from(dailySkyEphemeris);
  return Number(rows[0]?.value ?? 0);
}
