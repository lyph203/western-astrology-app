import { and, eq } from 'drizzle-orm';
import type { WesternAstroDb } from '../client.js';
import { etlJobCheckpoints, etlJobRuns } from '../schema.js';

export type EtlJobType = 'FULL_BACKFILL' | 'INTEGRITY_SYNC' | 'VERSION_REBUILD' | 'CACHE_CLEANUP';
export type EtlJobStatus = 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED_LOCKED';

export interface CreateEtlJobRunInput {
  readonly jobType: EtlJobType;
  readonly status: EtlJobStatus;
  readonly engineVersion: string;
  readonly dateFrom?: string | null | undefined;
  readonly dateTo?: string | null | undefined;
  readonly totalDaysExpected?: number | undefined;
  readonly errorMessage?: string | null | undefined;
}

export async function createEtlJobRun(
  db: WesternAstroDb,
  input: CreateEtlJobRunInput
): Promise<string> {
  const rows = await db
    .insert(etlJobRuns)
    .values({
      jobType: input.jobType,
      status: input.status,
      engineVersion: input.engineVersion,
      dateFrom: input.dateFrom ?? null,
      dateTo: input.dateTo ?? null,
      totalDaysExpected: input.totalDaysExpected ?? 0,
      rowsUpserted: 0,
      errorMessage: input.errorMessage ?? null
    })
    .returning({ id: etlJobRuns.id });

  const row = rows[0];
  if (!row) {
    throw new Error('Failed to create ETL job run');
  }
  return row.id;
}

export async function finishEtlJobRun(
  db: WesternAstroDb,
  runId: string,
  status: Exclude<EtlJobStatus, 'RUNNING'>,
  rowsUpserted: number,
  durationMs: number,
  errorMessage: string | null = null
): Promise<void> {
  await db
    .update(etlJobRuns)
    .set({
      status,
      rowsUpserted,
      errorMessage: errorMessage ? errorMessage.slice(0, 2000) : null,
      finishedAt: new Date(),
      durationMs: Math.round(durationMs)
    })
    .where(eq(etlJobRuns.id, runId));
}

export interface UpsertCheckpointInput {
  readonly jobType: EtlJobType;
  readonly targetYear: number;
  readonly engineVersion: string;
  readonly status: 'COMPLETED' | 'FAILED';
  readonly rowsProcessed: number;
  readonly checksumSha256: string;
  readonly lastRunId: string;
}

export async function upsertCheckpoint(
  db: WesternAstroDb,
  input: UpsertCheckpointInput
): Promise<void> {
  await db
    .insert(etlJobCheckpoints)
    .values({
      jobType: input.jobType,
      targetYear: input.targetYear,
      engineVersion: input.engineVersion,
      status: input.status,
      rowsProcessed: input.rowsProcessed,
      checksumSha256: input.checksumSha256,
      lastRunId: input.lastRunId,
      updatedAt: new Date()
    })
    .onConflictDoUpdate({
      target: [
        etlJobCheckpoints.jobType,
        etlJobCheckpoints.targetYear,
        etlJobCheckpoints.engineVersion
      ],
      set: {
        status: input.status,
        rowsProcessed: input.rowsProcessed,
        checksumSha256: input.checksumSha256,
        lastRunId: input.lastRunId,
        updatedAt: new Date()
      }
    });
}

export async function getCompletedCheckpointYears(
  db: WesternAstroDb,
  jobType: EtlJobType,
  engineVersion: string
): Promise<Set<number>> {
  const rows = await db
    .select({ targetYear: etlJobCheckpoints.targetYear })
    .from(etlJobCheckpoints)
    .where(
      and(
        eq(etlJobCheckpoints.jobType, jobType),
        eq(etlJobCheckpoints.engineVersion, engineVersion),
        eq(etlJobCheckpoints.status, 'COMPLETED')
      )
    );

  return new Set(rows.map((r) => r.targetYear));
}

export async function deleteCheckpointsForJobAndVersion(
  db: WesternAstroDb,
  jobType: EtlJobType,
  engineVersion: string
): Promise<void> {
  await db
    .delete(etlJobCheckpoints)
    .where(
      and(
        eq(etlJobCheckpoints.jobType, jobType),
        eq(etlJobCheckpoints.engineVersion, engineVersion)
      )
    );
}
