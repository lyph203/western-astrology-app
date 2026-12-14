import type { FastifyInstance } from 'fastify';
import {
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  computeDailySkyEphemeris,
  enumerateCivilDates,
  evaluateWesternDailyRecommendation,
  evaluateWesternRangeRecommendation,
  formatIsoDate,
  parseIsoDate,
  type DailySkyEphemeris,
  type WesternBirthInput
} from '@western-astro/core';
import {
  getDailySkiesInRange,
  getDailySkyByDate,
  getProfileById,
  getRecommendationCache,
  insertAuditLog,
  upsertDailySkyRows,
  upsertRecommendationCache,
  type DbConnection
} from '@western-astro/db';
import {
  dailyRecommendationRequestSchema,
  rangeRecommendationRequestSchema
} from '../schemas/common.schema.js';
import { AppError, zodErrorToAppError } from '../utils/errors.js';
import { computeDailyInputHash } from '../utils/hash.js';
import {
  isHanoiDefaultObserver,
  profileDtoToCoreBirthInput,
  toCoreBirthInput
} from '../utils/profile-mapper.js';

export function registerRecommendationRoutes(app: FastifyInstance, conn: DbConnection): void {
  app.post('/api/v1/recommendations/daily', async (request, reply) => {
    const startNs = process.hrtime.bigint();
    const parsed = dailyRecommendationRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw zodErrorToAppError(parsed.error);
    }

    const req = parsed.data;
    let birthInput: WesternBirthInput;
    let resolvedProfileId: string | null = null;

    if (req.profileId !== undefined) {
      const profile = await getProfileById(conn.db, req.profileId);
      if (!profile) {
        throw new AppError(404, 'PROFILE_NOT_FOUND', `Profile ${req.profileId} not found`);
      }
      resolvedProfileId = profile.id;
      birthInput = profileDtoToCoreBirthInput(profile);
    } else if (req.birthProfile !== undefined) {
      birthInput = toCoreBirthInput(req.birthProfile);
    } else {
      throw new AppError(400, 'VALIDATION_ERROR', 'Missing profileId or birthProfile');
    }

    const inputHash = computeDailyInputHash({
      birthInput,
      targetDate: req.targetDate,
      intent: req.intent,
      observerLat: req.observerLat,
      observerLon: req.observerLon,
      observerTzOffsetMinutes: req.observerTzOffsetMinutes,
      engineVersion: ENGINE_VERSION
    });

    const isCustomObserver = !isHanoiDefaultObserver(
      req.observerLat,
      req.observerLon,
      req.observerTzOffsetMinutes
    );

    const cachedRec = await getRecommendationCache(conn.db, inputHash, ENGINE_VERSION);
    if (cachedRec !== null) {
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      await insertAuditLog(conn.db, {
        requestId: request.id,
        profileId: resolvedProfileId,
        targetDate: req.targetDate,
        intent: req.intent,
        cacheHit: true,
        computeDurationMs: elapsedMs,
        engineVersion: ENGINE_VERSION
      });
      reply.header('X-Cache', 'HIT');
      return reply.status(200).send(cachedRec);
    }

    const targetCivil = parseIsoDate(req.targetDate);
    const targetInput = {
      targetDate: targetCivil,
      intent: req.intent,
      observerLat: req.observerLat,
      observerLon: req.observerLon,
      observerTzOffsetMinutes: req.observerTzOffsetMinutes
    };

    let result;
    if (isCustomObserver) {
      // Bypass daily_sky_ephemeris and NEVER overwrite Hanoi row
      result = evaluateWesternDailyRecommendation(birthInput, targetInput);
      reply.header('X-Cache', 'BYPASS');
    } else {
      let sky = await getDailySkyByDate(conn.db, req.targetDate);
      if (sky === null) {
        sky = computeDailySkyEphemeris(targetCivil, DEFAULT_OBSERVER);
        await upsertDailySkyRows(conn.db, [sky]);
      }
      result = evaluateWesternDailyRecommendation(birthInput, targetInput, {
        precomputedSky: sky,
        skySource: 'DB_CACHE'
      });
      reply.header('X-Cache', 'MISS');
    }

    await upsertRecommendationCache(conn.db, {
      inputHash,
      engineVersion: ENGINE_VERSION,
      profileId: resolvedProfileId,
      targetDate: req.targetDate,
      intent: req.intent,
      compatibilityScore: result.recommendation.compatibilityScore,
      primaryElement: result.recommendation.primaryElement,
      counterBalanceActivated: result.counterBalance.activated,
      responseJson: result
    });

    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    await insertAuditLog(conn.db, {
      requestId: request.id,
      profileId: resolvedProfileId,
      targetDate: req.targetDate,
      intent: req.intent,
      cacheHit: false,
      computeDurationMs: elapsedMs,
      engineVersion: ENGINE_VERSION
    });

    return reply.status(200).send(result);
  });

  app.post('/api/v1/recommendations/range', async (request, reply) => {
    const parsed = rangeRecommendationRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw zodErrorToAppError(parsed.error);
    }

    const req = parsed.data;
    let birthInput: WesternBirthInput;

    if (req.profileId !== undefined) {
      const profile = await getProfileById(conn.db, req.profileId);
      if (!profile) {
        throw new AppError(404, 'PROFILE_NOT_FOUND', `Profile ${req.profileId} not found`);
      }
      birthInput = profileDtoToCoreBirthInput(profile);
    } else if (req.birthProfile !== undefined) {
      birthInput = toCoreBirthInput(req.birthProfile);
    } else {
      throw new AppError(400, 'VALIDATION_ERROR', 'Missing profileId or birthProfile');
    }

    const startCivil = parseIsoDate(req.startDate);
    const endCivil = parseIsoDate(req.endDate);
    const isCustomObserver = !isHanoiDefaultObserver(
      req.observerLat,
      req.observerLon,
      req.observerTzOffsetMinutes
    );

    if (isCustomObserver) {
      const result = evaluateWesternRangeRecommendation(birthInput, {
        startDate: startCivil,
        endDate: endCivil,
        intent: req.intent,
        observerLat: req.observerLat,
        observerLon: req.observerLon,
        observerTzOffsetMinutes: req.observerTzOffsetMinutes
      });
      reply.header('X-Cache', 'BYPASS');
      return reply.status(200).send(result);
    }

    const cachedSkies = await getDailySkiesInRange(conn.db, req.startDate, req.endDate);
    const dates = enumerateCivilDates(startCivil, endCivil);
    const missingSkies: DailySkyEphemeris[] = [];
    const completeSkies: Record<string, DailySkyEphemeris> = { ...cachedSkies };

    for (const d of dates) {
      const iso = formatIsoDate(d);
      if (!completeSkies[iso]) {
        const computed = computeDailySkyEphemeris(d, DEFAULT_OBSERVER);
        completeSkies[iso] = computed;
        missingSkies.push(computed);
      }
    }

    if (missingSkies.length > 0) {
      await upsertDailySkyRows(conn.db, missingSkies);
      reply.header('X-Cache', 'MISS');
    } else {
      reply.header('X-Cache', 'HIT');
    }

    const result = evaluateWesternRangeRecommendation(birthInput, {
      startDate: startCivil,
      endDate: endCivil,
      intent: req.intent,
      observerLat: req.observerLat,
      observerLon: req.observerLon,
      observerTzOffsetMinutes: req.observerTzOffsetMinutes,
      precomputedSkies: completeSkies
    });

    return reply.status(200).send(result);
  });
}
