import type { FastifyInstance } from 'fastify';
import { ENGINE_VERSION } from '@western-astro/core';
import { countDailySkyRows, type DbConnection } from '@western-astro/db';
import { buildOpenApiSpec } from '../openapi.js';
import { AppError } from '../utils/errors.js';

export function registerSystemRoutes(app: FastifyInstance, conn: DbConnection): void {
  const openApiDoc = buildOpenApiSpec();

  app.get('/api/v1/health', async (_request, reply) => {
    try {
      await conn.queryRaw<{ ok: number }>('SELECT 1 AS ok;');
      const skyRowsCount = await countDailySkyRows(conn.db);
      reply.header('X-Cache', 'BYPASS');
      return reply.status(200).send({
        status: 'ok',
        engineVersion: ENGINE_VERSION,
        dbMode: conn.mode,
        skyRowsCount,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      throw new AppError(
        500,
        'INTERNAL_ENGINE_ERROR',
        'Database health check failed',
        err instanceof Error ? err.message : String(err)
      );
    }
  });

  app.get('/api/v1/openapi.json', async (_request, reply) => {
    reply.header('X-Cache', 'BYPASS');
    return reply.status(200).send(openApiDoc);
  });
}
