import type { FastifyInstance } from 'fastify';
import {
  DEFAULT_OBSERVER,
  ENGINE_VERSION,
  computeDailySkyEphemeris,
  computePlanetaryHours,
  parseIsoDate
} from '@western-astro/core';
import {
  getDailySkyByDate,
  upsertDailySkyRows,
  type DbConnection
} from '@western-astro/db';
import { isoDateSchema, planetaryHoursQuerySchema } from '../schemas/common.schema.js';
import { zodErrorToAppError } from '../utils/errors.js';
import { isHanoiDefaultObserver } from '../utils/profile-mapper.js';

export function registerSkyRoutes(app: FastifyInstance, conn: DbConnection): void {
  app.get('/api/v1/sky/:date', async (request, reply) => {
    const params = request.params as { date?: unknown };
    const parsedDate = isoDateSchema.safeParse(params.date);
    if (!parsedDate.success) {
      throw zodErrorToAppError(parsedDate.error);
    }

    const dateStr = parsedDate.data;
    const cached = await getDailySkyByDate(conn.db, dateStr);
    if (cached !== null) {
      reply.header('X-Cache', 'HIT');
      return reply.status(200).send(cached);
    }

    const computed = computeDailySkyEphemeris(parseIsoDate(dateStr), DEFAULT_OBSERVER);
    await upsertDailySkyRows(conn.db, [computed]);
    reply.header('X-Cache', 'MISS');
    return reply.status(200).send(computed);
  });

  app.get('/api/v1/planetary-hours/:date', async (request, reply) => {
    const params = request.params as { date?: unknown };
    const parsedDate = isoDateSchema.safeParse(params.date);
    if (!parsedDate.success) {
      throw zodErrorToAppError(parsedDate.error);
    }

    const parsedQuery = planetaryHoursQuerySchema.safeParse(request.query);
    if (!parsedQuery.success) {
      throw zodErrorToAppError(parsedQuery.error);
    }

    const dateStr = parsedDate.data;
    const { lat, lon, tzOffset } = parsedQuery.data;
    const civilDate = parseIsoDate(dateStr);

    if (isHanoiDefaultObserver(lat, lon, tzOffset)) {
      const cached = await getDailySkyByDate(conn.db, dateStr);
      if (cached !== null) {
        reply.header('X-Cache', 'HIT');
        return reply.status(200).send({
          engineVersion: ENGINE_VERSION,
          gregorianDate: dateStr,
          observer: cached.observer,
          planetaryDayRuler: cached.planetaryDayRuler,
          sunriseLocal: cached.sunriseLocal,
          sunsetLocal: cached.sunsetLocal,
          nextSunriseLocal: cached.nextSunriseLocal,
          daylightMinutes: cached.daylightMinutes,
          dayHourMinutes: cached.dayHourMinutes,
          nightHourMinutes: cached.nightHourMinutes,
          slots: cached.planetaryHours,
          dataProvenance: {
            skySource: 'DB_CACHE',
            engineVersion: ENGINE_VERSION
          }
        });
      }

      const computed = computeDailySkyEphemeris(civilDate, DEFAULT_OBSERVER);
      await upsertDailySkyRows(conn.db, [computed]);
      reply.header('X-Cache', 'MISS');
      return reply.status(200).send({
        engineVersion: ENGINE_VERSION,
        gregorianDate: dateStr,
        observer: computed.observer,
        planetaryDayRuler: computed.planetaryDayRuler,
        sunriseLocal: computed.sunriseLocal,
        sunsetLocal: computed.sunsetLocal,
        nextSunriseLocal: computed.nextSunriseLocal,
        daylightMinutes: computed.daylightMinutes,
        dayHourMinutes: computed.dayHourMinutes,
        nightHourMinutes: computed.nightHourMinutes,
        slots: computed.planetaryHours,
        dataProvenance: {
          skySource: 'CORE_COMPUTED',
          engineVersion: ENGINE_VERSION
        }
      });
    }

    // Custom observer coordinates: BYPASS daily_sky_ephemeris and NEVER overwrite Hanoi row
    const observer = { latitude: lat, longitude: lon, tzOffsetMin: tzOffset };
    const schedule = computePlanetaryHours(civilDate, observer);
    reply.header('X-Cache', 'BYPASS');
    return reply.status(200).send({
      engineVersion: ENGINE_VERSION,
      gregorianDate: dateStr,
      observer,
      planetaryDayRuler: schedule.planetaryDayRuler,
      sunriseLocal: schedule.sunriseLocal,
      sunsetLocal: schedule.sunsetLocal,
      nextSunriseLocal: schedule.nextSunriseLocal,
      daylightMinutes: schedule.daylightMinutes,
      dayHourMinutes: schedule.dayHourMinutes,
      nightHourMinutes: schedule.nightHourMinutes,
      slots: schedule.slots,
      dataProvenance: {
        skySource: 'CORE_COMPUTED',
        engineVersion: ENGINE_VERSION
      }
    });
  });
}
