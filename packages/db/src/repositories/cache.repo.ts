import { and, eq, gt, sql } from 'drizzle-orm';
import type {
  AstroElement,
  WesternDayIntent,
  WesternRecommendationResult
} from '@western-astro/core';
import type { DbConnection, WesternAstroDb } from '../client.js';
import {
  calculationAuditLogs,
  dailyAstroRecommendationCache
} from '../schema.js';

export interface UpsertRecommendationCacheInput {
  readonly inputHash: string;
  readonly engineVersion: string;
  readonly profileId: string | null;
  readonly targetDate: string;
  readonly intent: WesternDayIntent;
  readonly compatibilityScore: number;
  readonly primaryElement: AstroElement;
  readonly counterBalanceActivated: boolean;
  readonly responseJson: WesternRecommendationResult;
  readonly ttlMs?: number | undefined;
}

export async function getRecommendationCache(
  db: WesternAstroDb,
  inputHash: string,
  engineVersion: string
): Promise<WesternRecommendationResult | null> {
  const now = new Date();
  const rows = await db
    .select()
    .from(dailyAstroRecommendationCache)
    .where(
      and(
        eq(dailyAstroRecommendationCache.inputHash, inputHash),
        eq(dailyAstroRecommendationCache.engineVersion, engineVersion),
        gt(dailyAstroRecommendationCache.expiresAt, now)
      )
    )
    .limit(1);

  const row = rows[0];
  return row ? (row.responseJson as WesternRecommendationResult) : null;
}

export async function upsertRecommendationCache(
  db: WesternAstroDb,
  input: UpsertRecommendationCacheInput
): Promise<void> {
  const ttlMs = input.ttlMs ?? 7 * 86_400_000;
  const expiresAt = new Date(Date.now() + ttlMs);

  await db
    .insert(dailyAstroRecommendationCache)
    .values({
      inputHash: input.inputHash,
      engineVersion: input.engineVersion,
      profileId: input.profileId,
      targetDate: input.targetDate,
      intent: input.intent,
      compatibilityScore: input.compatibilityScore,
      primaryElement: input.primaryElement,
      counterBalanceActivated: input.counterBalanceActivated,
      responseJson: input.responseJson,
      expiresAt
    })
    .onConflictDoUpdate({
      target: [
        dailyAstroRecommendationCache.inputHash,
        dailyAstroRecommendationCache.engineVersion
      ],
      set: {
        profileId: input.profileId,
        targetDate: input.targetDate,
        intent: input.intent,
        compatibilityScore: input.compatibilityScore,
        primaryElement: input.primaryElement,
        counterBalanceActivated: input.counterBalanceActivated,
        responseJson: input.responseJson,
        expiresAt
      }
    });
}

export interface InsertAuditLogInput {
  readonly requestId: string;
  readonly profileId: string | null;
  readonly targetDate: string;
  readonly intent: WesternDayIntent;
  readonly cacheHit: boolean;
  readonly computeDurationMs: number;
  readonly engineVersion: string;
}

export async function insertAuditLog(
  db: WesternAstroDb,
  input: InsertAuditLogInput
): Promise<void> {
  await db.insert(calculationAuditLogs).values({
    requestId: input.requestId,
    profileId: input.profileId,
    targetDate: input.targetDate,
    intent: input.intent,
    cacheHit: input.cacheHit,
    computeDurationMs: input.computeDurationMs.toFixed(3),
    engineVersion: input.engineVersion
  });
}

export interface CacheCleanupResult {
  readonly deletedCacheRows: number;
  readonly deletedAuditRows: number;
}

export async function cleanupExpiredCacheAndAuditLogs(
  conn: DbConnection,
  batchSize = 5000
): Promise<CacheCleanupResult> {
  let deletedCacheRows = 0;
  for (;;) {
    const rows = await conn.queryRaw<{ deleted_count: number | string }>(
      `WITH doomed AS (
         SELECT id FROM daily_astro_recommendation_cache
         WHERE expires_at < NOW()
         LIMIT $1
       ),
       del AS (
         DELETE FROM daily_astro_recommendation_cache
         WHERE id IN (SELECT id FROM doomed)
         RETURNING id
       )
       SELECT COUNT(*)::int AS deleted_count FROM del;`,
      [batchSize]
    );
    const count = Number(rows[0]?.deleted_count ?? 0);
    deletedCacheRows += count;
    if (count < batchSize) {
      break;
    }
  }

  let deletedAuditRows = 0;
  for (;;) {
    const rows = await conn.queryRaw<{ deleted_count: number | string }>(
      `WITH doomed AS (
         SELECT id FROM calculation_audit_logs
         WHERE created_at < NOW() - INTERVAL '90 days'
         LIMIT $1
       ),
       del AS (
         DELETE FROM calculation_audit_logs
         WHERE id IN (SELECT id FROM doomed)
         RETURNING id
       )
       SELECT COUNT(*)::int AS deleted_count FROM del;`,
      [batchSize]
    );
    const count = Number(rows[0]?.deleted_count ?? 0);
    deletedAuditRows += count;
    if (count < batchSize) {
      break;
    }
  }

  // Keep sql import used cleanly or remove if unused
  void sql;

  return {
    deletedCacheRows,
    deletedAuditRows
  };
}
