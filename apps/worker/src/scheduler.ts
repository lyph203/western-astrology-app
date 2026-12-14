import { Cron } from 'croner';
import type { DbConnection } from '@western-astro/db';
import { runCacheCleanup, runIntegritySync } from './jobs.js';

export interface SchedulerHandle {
  readonly integrityJob: Cron;
  readonly cleanupJob: Cron;
  stop(): Promise<void>;
}

export function startScheduler(conn: DbConnection): SchedulerHandle {
  // 00:20 Asia/Ho_Chi_Minh: integrity-sync
  const integrityJob = new Cron(
    '0 20 0 * * *',
    { timezone: 'Asia/Ho_Chi_Minh', protect: true },
    async () => {
      const currentYear = new Date().getUTCFullYear();
      const fromYear = Math.max(1900, currentYear - 1);
      const toYear = Math.min(2100, currentYear + 2);
      const res = await runIntegritySync(conn, { fromYear, toYear });
      console.log(JSON.stringify({ event: 'CRON_INTEGRITY_SYNC', ...res }));
    }
  );

  // 02:10 Asia/Ho_Chi_Minh: cache-cleanup
  const cleanupJob = new Cron(
    '0 10 2 * * *',
    { timezone: 'Asia/Ho_Chi_Minh', protect: true },
    async () => {
      const res = await runCacheCleanup(conn);
      console.log(JSON.stringify({ event: 'CRON_CACHE_CLEANUP', ...res }));
    }
  );

  let stopped = false;
  const stop = async (): Promise<void> => {
    if (stopped) return;
    stopped = true;
    integrityJob.stop();
    cleanupJob.stop();
    await conn.close();
  };

  console.log(
    JSON.stringify({
      event: 'WESTERN_WORKER_SCHEDULER_STARTED',
      timezone: 'Asia/Ho_Chi_Minh',
      jobs: ['0 20 0 * * * (integrity-sync)', '0 10 2 * * * (cache-cleanup)']
    })
  );

  return { integrityJob, cleanupJob, stop };
}
