import type { DbConnection } from '@western-astro/db';

export const DEFAULT_ETL_LOCK_KEY = 'western_astro_etl_daily_sky';

const defaultInProcessLocks = new Set<string>();

export interface AcquiredAdvisoryLock {
  readonly acquired: boolean;
  release(): Promise<void>;
}

export async function acquireEtlAdvisoryLock(
  conn: DbConnection,
  lockKey: string = DEFAULT_ETL_LOCK_KEY,
  inProcessRegistry: Set<string> = defaultInProcessLocks
): Promise<AcquiredAdvisoryLock> {
  if (conn.mode === 'postgres' && conn.pool !== null) {
    const client = await conn.pool.connect();
    try {
      const res = await client.query<{ acquired: boolean }>(
        'SELECT pg_try_advisory_lock(hashtext($1)) AS acquired;',
        [lockKey]
      );
      const acquired = Boolean(res.rows[0]?.acquired);
      if (!acquired) {
        client.release();
        return {
          acquired: false,
          async release(): Promise<void> {}
        };
      }

      let released = false;
      return {
        acquired: true,
        async release(): Promise<void> {
          if (released) return;
          released = true;
          try {
            await client.query('SELECT pg_advisory_unlock(hashtext($1));', [lockKey]);
          } finally {
            client.release();
          }
        }
      };
    } catch (err) {
      client.release();
      throw err;
    }
  }

  // Single-session embedded PGlite mode: PostgreSQL session advisory locks are re-entrant
  // on the same connection, so we enforce exclusivity with an in-process Set guard as well.
  if (inProcessRegistry.has(lockKey)) {
    return {
      acquired: false,
      async release(): Promise<void> {}
    };
  }

  inProcessRegistry.add(lockKey);
  try {
    await conn.queryRaw<{ acquired: boolean }>(
      'SELECT pg_try_advisory_lock(hashtext($1)) AS acquired;',
      [lockKey]
    );
  } catch {
    inProcessRegistry.delete(lockKey);
    throw new Error('Failed to acquire PGlite advisory lock');
  }

  let released = false;
  return {
    acquired: true,
    async release(): Promise<void> {
      if (released) return;
      released = true;
      try {
        await conn.queryRaw('SELECT pg_advisory_unlock(hashtext($1));', [lockKey]);
      } finally {
        inProcessRegistry.delete(lockKey);
      }
    }
  };
}
