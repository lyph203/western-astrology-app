export * from './schema.js';
export {
  createDbConnection,
  type CreateDbOptions,
  type DbConnection,
  type DbMode,
  type WesternAstroDb
} from './client.js';
export { bootstrapSchema, IDEMPOTENT_DDL_STATEMENTS } from './bootstrap.js';
export { seedReferenceTables, type SeedReferenceSummary } from './seed-reference.js';
export {
  toDbSkyRow,
  toDailySkyCoreDto,
  upsertDailySkyRows,
  getDailySkyByDate,
  getDailySkiesInRange,
  countDailySkyRows,
  type DailySkyRow,
  type DailySkyInsert
} from './repositories/sky.repo.js';
export {
  toNatalProfileDto,
  createProfile,
  getProfileById,
  listProfiles,
  updateProfile,
  deleteProfile,
  type UserNatalProfileRow,
  type NatalProfileDto,
  type CreateNatalProfileInput,
  type UpdateNatalProfileInput,
  type ListProfilesParams,
  type ListProfilesResult
} from './repositories/profile.repo.js';
export {
  getRecommendationCache,
  upsertRecommendationCache,
  insertAuditLog,
  cleanupExpiredCacheAndAuditLogs,
  type UpsertRecommendationCacheInput,
  type InsertAuditLogInput,
  type CacheCleanupResult
} from './repositories/cache.repo.js';
export {
  createEtlJobRun,
  finishEtlJobRun,
  upsertCheckpoint,
  getCompletedCheckpointYears,
  deleteCheckpointsForJobAndVersion,
  type EtlJobType,
  type EtlJobStatus,
  type CreateEtlJobRunInput,
  type UpsertCheckpointInput
} from './repositories/etl.repo.js';
