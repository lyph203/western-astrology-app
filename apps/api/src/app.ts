import crypto from 'node:crypto';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { ENGINE_VERSION } from '@western-astro/core';
import { createDbConnection, type DbConnection } from '@western-astro/db';
import { runApiStartupBootstrap } from './bootstrap.js';
import { registerNatalRoutes } from './routes/natal.routes.js';
import { registerProfileRoutes } from './routes/profiles.routes.js';
import { registerRecommendationRoutes } from './routes/recommendations.routes.js';
import { registerSkyRoutes } from './routes/sky.routes.js';
import { registerSystemRoutes } from './routes/system.routes.js';
import { AppError, type ErrorEnvelope } from './utils/errors.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CreateAppOptions {
  readonly dbConnection?: DbConnection | undefined;
  readonly pgliteDataDir?: string | undefined;
  readonly databaseUrl?: string | undefined;
  readonly skipAutoBootstrap?: boolean | undefined;
  readonly rateLimitMax?: number | undefined;
  readonly logger?: boolean | undefined;
}

export interface CreatedApp {
  readonly app: FastifyInstance;
  readonly conn: DbConnection;
}

export async function createApp(options: CreateAppOptions = {}): Promise<CreatedApp> {
  const ownsConnection = options.dbConnection === undefined;
  const conn =
    options.dbConnection ??
    (await createDbConnection({
      databaseUrl: options.databaseUrl,
      pgliteDataDir: options.pgliteDataDir
    }));

  const skipBootstrap =
    options.skipAutoBootstrap ?? process.env['SKIP_AUTO_BOOTSTRAP'] === 'true';
  if (!skipBootstrap) {
    await runApiStartupBootstrap(conn);
  }

  const app = Fastify({
    logger: options.logger ?? false,
    genReqId: (req) => {
      const incoming = req.headers['x-request-id'];
      if (typeof incoming === 'string' && UUID_REGEX.test(incoming)) {
        return incoming;
      }
      return crypto.randomUUID();
    }
  });

  await app.register(cors, {
    origin: true,
    exposedHeaders: ['X-Request-Id', 'X-Engine-Version', 'X-Cache']
  });

  await app.register(rateLimit, {
    max: options.rateLimitMax ?? 300,
    timeWindow: '1 minute',
    errorResponseBuilder: (request, context) => {
      const envelope: ErrorEnvelope = {
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Quá giới hạn truy cập (${context.max} requests/${context.after})`,
          requestId: request.id
        }
      };
      return envelope;
    }
  });

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Request-Id', request.id);
    reply.header('X-Engine-Version', ENGINE_VERSION);
    if (!reply.hasHeader('X-Cache')) {
      reply.header('X-Cache', 'BYPASS');
    }
    return payload;
  });

  app.setNotFoundHandler((request, reply) => {
    const envelope: ErrorEnvelope = {
      error: {
        code: 'VALIDATION_ERROR',
        message: `Route ${request.method} ${request.url} not found`,
        requestId: request.id
      }
    };
    return reply.status(404).send(envelope);
  });

  app.setErrorHandler((err: FastifyError | AppError | Error, request, reply) => {
    if (err instanceof AppError) {
      const envelope: ErrorEnvelope = {
        error: {
          code: err.code,
          message: err.message,
          requestId: request.id,
          ...(err.details !== undefined ? { details: err.details } : {})
        }
      };
      return reply.status(err.statusCode).send(envelope);
    }

    const fastifyErr = err as FastifyError;
    if (fastifyErr.statusCode === 429) {
      const envelope: ErrorEnvelope = {
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: fastifyErr.message,
          requestId: request.id
        }
      };
      return reply.status(429).send(envelope);
    }

    if (
      fastifyErr.statusCode === 400 ||
      fastifyErr.code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
      fastifyErr.code === 'FST_ERR_CTP_EMPTY_JSON_BODY' ||
      fastifyErr instanceof SyntaxError
    ) {
      const envelope: ErrorEnvelope = {
        error: {
          code: 'VALIDATION_ERROR',
          message: fastifyErr.message || 'Malformed request body',
          requestId: request.id
        }
      };
      return reply.status(400).send(envelope);
    }

    const envelope: ErrorEnvelope = {
      error: {
        code: 'INTERNAL_ENGINE_ERROR',
        message: err.message || 'Internal engine error',
        requestId: request.id
      }
    };
    return reply.status(500).send(envelope);
  });

  registerSystemRoutes(app, conn);
  registerSkyRoutes(app, conn);
  registerNatalRoutes(app);
  registerRecommendationRoutes(app, conn);
  registerProfileRoutes(app, conn);

  app.addHook('onClose', async () => {
    if (ownsConnection) {
      await conn.close();
    }
  });

  return { app, conn };
}
