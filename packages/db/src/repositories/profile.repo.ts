import { asc, count, eq } from 'drizzle-orm';
import type {
  AstrologyConfidence,
  NatalChartResult,
  NumerologyProfile,
  ZodiacSignId
} from '@western-astro/core';
import type { WesternAstroDb } from '../client.js';
import { userNatalProfiles } from '../schema.js';

export type UserNatalProfileRow = typeof userNatalProfiles.$inferSelect;

export interface NatalProfileDto {
  readonly id: string;
  readonly externalUserRef: string | null;
  readonly fullName: string | null;
  readonly birthDate: string;
  readonly birthTime: string | null;
  readonly timezone: string;
  readonly timezoneOffsetMin: number;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly astrologyConfidence: AstrologyConfidence;
  readonly sunSignCode: ZodiacSignId;
  readonly ascendantSignCode: ZodiacSignId | null;
  readonly descendantSignCode: ZodiacSignId | null;
  readonly mcSignCode: ZodiacSignId | null;
  readonly icSignCode: ZodiacSignId | null;
  readonly lifePathNumber: number;
  readonly natalChartJson: NatalChartResult;
  readonly numerologyProfileJson: NumerologyProfile;
  readonly engineVersion: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateNatalProfileInput {
  readonly externalUserRef?: string | null | undefined;
  readonly fullName?: string | null | undefined;
  readonly birthDate: string;
  readonly birthTime?: string | null | undefined;
  readonly timezone: string;
  readonly timezoneOffsetMin: number;
  readonly latitude?: number | null | undefined;
  readonly longitude?: number | null | undefined;
  readonly astrologyConfidence: AstrologyConfidence;
  readonly sunSignCode: ZodiacSignId;
  readonly ascendantSignCode: ZodiacSignId | null;
  readonly descendantSignCode: ZodiacSignId | null;
  readonly mcSignCode: ZodiacSignId | null;
  readonly icSignCode: ZodiacSignId | null;
  readonly lifePathNumber: number;
  readonly natalChartJson: NatalChartResult;
  readonly numerologyProfileJson: NumerologyProfile;
  readonly engineVersion: string;
}

export interface UpdateNatalProfileInput {
  readonly externalUserRef?: string | null | undefined;
  readonly fullName?: string | null | undefined;
  readonly birthDate?: string | undefined;
  readonly birthTime?: string | null | undefined;
  readonly timezone?: string | undefined;
  readonly timezoneOffsetMin?: number | undefined;
  readonly latitude?: number | null | undefined;
  readonly longitude?: number | null | undefined;
  readonly astrologyConfidence: AstrologyConfidence;
  readonly sunSignCode: ZodiacSignId;
  readonly ascendantSignCode: ZodiacSignId | null;
  readonly descendantSignCode: ZodiacSignId | null;
  readonly mcSignCode: ZodiacSignId | null;
  readonly icSignCode: ZodiacSignId | null;
  readonly lifePathNumber: number;
  readonly natalChartJson: NatalChartResult;
  readonly numerologyProfileJson: NumerologyProfile;
  readonly engineVersion: string;
}

export interface ListProfilesParams {
  readonly externalUserRef?: string | undefined;
  readonly limit?: number | undefined;
  readonly offset?: number | undefined;
}

export interface ListProfilesResult {
  readonly items: readonly NatalProfileDto[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

export function toNatalProfileDto(row: UserNatalProfileRow): NatalProfileDto {
  return {
    id: row.id,
    externalUserRef: row.externalUserRef,
    fullName: row.fullName,
    birthDate: row.birthDate,
    birthTime: row.birthTime,
    timezone: row.timezone,
    timezoneOffsetMin: row.timezoneOffsetMin,
    latitude: row.latitude !== null ? Number(row.latitude) : null,
    longitude: row.longitude !== null ? Number(row.longitude) : null,
    astrologyConfidence: row.astrologyConfidence as AstrologyConfidence,
    sunSignCode: row.sunSignCode as ZodiacSignId,
    ascendantSignCode: row.ascendantSignCode as ZodiacSignId | null,
    descendantSignCode: row.descendantSignCode as ZodiacSignId | null,
    mcSignCode: row.mcSignCode as ZodiacSignId | null,
    icSignCode: row.icSignCode as ZodiacSignId | null,
    lifePathNumber: row.lifePathNumber,
    natalChartJson: row.natalChartJson as NatalChartResult,
    numerologyProfileJson: row.numerologyProfileJson as NumerologyProfile,
    engineVersion: row.engineVersion,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : new Date(row.createdAt).toISOString(),
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : new Date(row.updatedAt).toISOString()
  };
}

export async function createProfile(
  db: WesternAstroDb,
  input: CreateNatalProfileInput
): Promise<NatalProfileDto> {
  const rows = await db
    .insert(userNatalProfiles)
    .values({
      externalUserRef: input.externalUserRef ?? null,
      fullName: input.fullName ?? null,
      birthDate: input.birthDate,
      birthTime: input.birthTime ?? null,
      timezone: input.timezone,
      timezoneOffsetMin: input.timezoneOffsetMin,
      latitude:
        input.latitude !== null && input.latitude !== undefined
          ? input.latitude.toFixed(6)
          : null,
      longitude:
        input.longitude !== null && input.longitude !== undefined
          ? input.longitude.toFixed(6)
          : null,
      astrologyConfidence: input.astrologyConfidence,
      sunSignCode: input.sunSignCode,
      ascendantSignCode: input.ascendantSignCode,
      descendantSignCode: input.descendantSignCode,
      mcSignCode: input.mcSignCode,
      icSignCode: input.icSignCode,
      lifePathNumber: input.lifePathNumber,
      natalChartJson: input.natalChartJson,
      numerologyProfileJson: input.numerologyProfileJson,
      engineVersion: input.engineVersion
    })
    .returning();

  const created = rows[0];
  if (!created) {
    throw new Error('Failed to create natal profile');
  }
  return toNatalProfileDto(created);
}

export async function getProfileById(
  db: WesternAstroDb,
  id: string
): Promise<NatalProfileDto | null> {
  const rows = await db
    .select()
    .from(userNatalProfiles)
    .where(eq(userNatalProfiles.id, id))
    .limit(1);

  const row = rows[0];
  return row ? toNatalProfileDto(row) : null;
}

export async function listProfiles(
  db: WesternAstroDb,
  params: ListProfilesParams = {}
): Promise<ListProfilesResult> {
  const limit = Math.min(100, Math.max(1, params.limit ?? 50));
  const offset = Math.max(0, params.offset ?? 0);

  const whereClause =
    params.externalUserRef !== undefined
      ? eq(userNatalProfiles.externalUserRef, params.externalUserRef)
      : undefined;

  const totalRows = whereClause
    ? await db.select({ value: count() }).from(userNatalProfiles).where(whereClause)
    : await db.select({ value: count() }).from(userNatalProfiles);

  const total = Number(totalRows[0]?.value ?? 0);

  const rows = whereClause
    ? await db
        .select()
        .from(userNatalProfiles)
        .where(whereClause)
        .orderBy(asc(userNatalProfiles.createdAt), asc(userNatalProfiles.id))
        .limit(limit)
        .offset(offset)
    : await db
        .select()
        .from(userNatalProfiles)
        .orderBy(asc(userNatalProfiles.createdAt), asc(userNatalProfiles.id))
        .limit(limit)
        .offset(offset);

  return {
    items: rows.map(toNatalProfileDto),
    total,
    limit,
    offset
  };
}

export async function updateProfile(
  db: WesternAstroDb,
  id: string,
  input: UpdateNatalProfileInput
): Promise<NatalProfileDto | null> {
  const setFields: Partial<typeof userNatalProfiles.$inferInsert> = {
    astrologyConfidence: input.astrologyConfidence,
    sunSignCode: input.sunSignCode,
    ascendantSignCode: input.ascendantSignCode,
    descendantSignCode: input.descendantSignCode,
    mcSignCode: input.mcSignCode,
    icSignCode: input.icSignCode,
    lifePathNumber: input.lifePathNumber,
    natalChartJson: input.natalChartJson,
    numerologyProfileJson: input.numerologyProfileJson,
    engineVersion: input.engineVersion,
    updatedAt: new Date()
  };

  if (input.externalUserRef !== undefined) {
    setFields.externalUserRef = input.externalUserRef;
  }
  if (input.fullName !== undefined) {
    setFields.fullName = input.fullName;
  }
  if (input.birthDate !== undefined) {
    setFields.birthDate = input.birthDate;
  }
  if (input.birthTime !== undefined) {
    setFields.birthTime = input.birthTime;
  }
  if (input.timezone !== undefined) {
    setFields.timezone = input.timezone;
  }
  if (input.timezoneOffsetMin !== undefined) {
    setFields.timezoneOffsetMin = input.timezoneOffsetMin;
  }
  if (input.latitude !== undefined) {
    setFields.latitude = input.latitude === null ? null : input.latitude.toFixed(6);
  }
  if (input.longitude !== undefined) {
    setFields.longitude = input.longitude === null ? null : input.longitude.toFixed(6);
  }

  const rows = await db
    .update(userNatalProfiles)
    .set(setFields)
    .where(eq(userNatalProfiles.id, id))
    .returning();

  const updated = rows[0];
  return updated ? toNatalProfileDto(updated) : null;
}

export async function deleteProfile(db: WesternAstroDb, id: string): Promise<boolean> {
  const rows = await db
    .delete(userNatalProfiles)
    .where(eq(userNatalProfiles.id, id))
    .returning({ id: userNatalProfiles.id });

  return rows.length > 0;
}
