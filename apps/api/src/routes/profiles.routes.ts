import type { FastifyInstance } from 'fastify';
import {
  ENGINE_VERSION,
  analyzeNatalAndNumerology
} from '@western-astro/core';
import {
  createProfile,
  deleteProfile,
  getProfileById,
  listProfiles,
  updateProfile,
  type DbConnection
} from '@western-astro/db';
import {
  createProfileRequestSchema,
  listProfilesQuerySchema,
  updateProfileRequestSchema,
  uuidParamSchema
} from '../schemas/common.schema.js';
import { AppError, zodErrorToAppError } from '../utils/errors.js';
import { toCoreBirthInput } from '../utils/profile-mapper.js';

export function registerProfileRoutes(app: FastifyInstance, conn: DbConnection): void {
  app.get('/api/v1/profiles', async (request, reply) => {
    const parsedQuery = listProfilesQuerySchema.safeParse(request.query);
    if (!parsedQuery.success) {
      throw zodErrorToAppError(parsedQuery.error);
    }

    const result = await listProfiles(conn.db, {
      externalUserRef: parsedQuery.data.externalUserRef,
      limit: parsedQuery.data.limit,
      offset: parsedQuery.data.offset
    });

    reply.header('X-Cache', 'BYPASS');
    return reply.status(200).send(result);
  });

  app.post('/api/v1/profiles', async (request, reply) => {
    const parsed = createProfileRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw zodErrorToAppError(parsed.error);
    }

    const data = parsed.data;
    const birthInput = toCoreBirthInput(data);
    const analysis = analyzeNatalAndNumerology(birthInput);

    const created = await createProfile(conn.db, {
      externalUserRef: data.externalUserRef,
      fullName: data.fullName,
      birthDate: data.birthDate,
      birthTime: data.birthTime,
      timezone: data.timezone,
      timezoneOffsetMin: data.timezoneOffsetMinutes,
      latitude: data.latitude,
      longitude: data.longitude,
      astrologyConfidence: analysis.natalChart.astrologyConfidence,
      sunSignCode: analysis.natalChart.sunSign,
      ascendantSignCode: analysis.natalChart.ascendant?.sign ?? null,
      descendantSignCode: analysis.natalChart.descendant?.sign ?? null,
      mcSignCode: analysis.natalChart.mc?.sign ?? null,
      icSignCode: analysis.natalChart.ic?.sign ?? null,
      lifePathNumber: analysis.numerology.lifePathNumber,
      natalChartJson: analysis.natalChart,
      numerologyProfileJson: analysis.numerology,
      engineVersion: ENGINE_VERSION
    });

    reply.header('X-Cache', 'BYPASS');
    return reply.status(201).send(created);
  });

  app.get('/api/v1/profiles/:id', async (request, reply) => {
    const params = request.params as { id?: unknown };
    const parsedId = uuidParamSchema.safeParse(params.id);
    if (!parsedId.success) {
      throw zodErrorToAppError(parsedId.error);
    }

    const profile = await getProfileById(conn.db, parsedId.data);
    if (!profile) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', `Profile ${parsedId.data} not found`);
    }

    reply.header('X-Cache', 'BYPASS');
    return reply.status(200).send(profile);
  });

  app.patch('/api/v1/profiles/:id', async (request, reply) => {
    const params = request.params as { id?: unknown };
    const parsedId = uuidParamSchema.safeParse(params.id);
    if (!parsedId.success) {
      throw zodErrorToAppError(parsedId.error);
    }

    const existing = await getProfileById(conn.db, parsedId.data);
    if (!existing) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', `Profile ${parsedId.data} not found`);
    }

    const parsedBody = updateProfileRequestSchema.safeParse(request.body);
    if (!parsedBody.success) {
      throw zodErrorToAppError(parsedBody.error);
    }

    const patch = parsedBody.data;

    const mergedBirthDate = patch.birthDate ?? existing.birthDate;
    const mergedBirthTime =
      patch.birthTime !== undefined ? patch.birthTime : existing.birthTime;
    const mergedFullName =
      patch.fullName !== undefined ? patch.fullName : existing.fullName;
    const mergedTimezoneOffsetMin =
      patch.timezoneOffsetMinutes !== undefined
        ? patch.timezoneOffsetMinutes
        : existing.timezoneOffsetMin;
    const mergedLatitude =
      patch.latitude !== undefined ? patch.latitude : existing.latitude;
    const mergedLongitude =
      patch.longitude !== undefined ? patch.longitude : existing.longitude;

    const coreBirthInput = toCoreBirthInput({
      birthDate: mergedBirthDate,
      birthTime: mergedBirthTime,
      fullName: mergedFullName,
      timezoneOffsetMinutes: mergedTimezoneOffsetMin,
      latitude: mergedLatitude,
      longitude: mergedLongitude
    });

    const analysis = analyzeNatalAndNumerology(coreBirthInput);

    const updated = await updateProfile(conn.db, existing.id, {
      ...(patch.externalUserRef !== undefined
        ? { externalUserRef: patch.externalUserRef }
        : {}),
      ...(patch.fullName !== undefined ? { fullName: patch.fullName } : {}),
      ...(patch.birthDate !== undefined ? { birthDate: patch.birthDate } : {}),
      ...(patch.birthTime !== undefined ? { birthTime: patch.birthTime } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      ...(patch.timezoneOffsetMinutes !== undefined
        ? { timezoneOffsetMin: patch.timezoneOffsetMinutes }
        : {}),
      ...(patch.latitude !== undefined ? { latitude: patch.latitude } : {}),
      ...(patch.longitude !== undefined ? { longitude: patch.longitude } : {}),
      astrologyConfidence: analysis.natalChart.astrologyConfidence,
      sunSignCode: analysis.natalChart.sunSign,
      ascendantSignCode: analysis.natalChart.ascendant?.sign ?? null,
      descendantSignCode: analysis.natalChart.descendant?.sign ?? null,
      mcSignCode: analysis.natalChart.mc?.sign ?? null,
      icSignCode: analysis.natalChart.ic?.sign ?? null,
      lifePathNumber: analysis.numerology.lifePathNumber,
      natalChartJson: analysis.natalChart,
      numerologyProfileJson: analysis.numerology,
      engineVersion: ENGINE_VERSION
    });

    if (!updated) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', `Profile ${parsedId.data} not found`);
    }

    reply.header('X-Cache', 'BYPASS');
    return reply.status(200).send(updated);
  });

  app.delete('/api/v1/profiles/:id', async (request, reply) => {
    const params = request.params as { id?: unknown };
    const parsedId = uuidParamSchema.safeParse(params.id);
    if (!parsedId.success) {
      throw zodErrorToAppError(parsedId.error);
    }

    const deleted = await deleteProfile(conn.db, parsedId.data);
    if (!deleted) {
      throw new AppError(404, 'PROFILE_NOT_FOUND', `Profile ${parsedId.data} not found`);
    }

    reply.header('X-Cache', 'BYPASS');
    return reply.status(204).send();
  });
}
