import type { FastifyInstance } from 'fastify';
import {
  ENGINE_VERSION,
  analyzeNatalAndNumerology,
  parseIsoDate
} from '@western-astro/core';
import { natalAnalyzeRequestSchema } from '../schemas/common.schema.js';
import { zodErrorToAppError } from '../utils/errors.js';
import { toCoreBirthInput } from '../utils/profile-mapper.js';

export function registerNatalRoutes(app: FastifyInstance): void {
  app.post('/api/v1/natal/analyze', async (request, reply) => {
    const parsed = natalAnalyzeRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw zodErrorToAppError(parsed.error);
    }

    const data = parsed.data;
    const birthInput = toCoreBirthInput(data);
    const referenceDate =
      data.referenceDate !== undefined ? parseIsoDate(data.referenceDate) : birthInput.birthDate;

    const analysis = analyzeNatalAndNumerology(birthInput, referenceDate);

    reply.header('X-Cache', 'BYPASS');
    return reply.status(200).send({
      engineVersion: ENGINE_VERSION,
      natalChart: analysis.natalChart,
      baseline: analysis.baseline,
      numerology: analysis.numerology
    });
  });
}
