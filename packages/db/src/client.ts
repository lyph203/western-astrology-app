import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema.js';

export type WesternAstroDb = PgDatabase<PgQueryResultHKT, typeof schema>;
export type DbMode = 'pglite' | 'postgres';

export interface CreateDbOptions {
  readonly databaseUrl?: string | undefined;
  readonly pgliteDataDir?: string | undefined;
}

export interface DbConnection {
  readonly db: WesternAstroDb;
  readonly mode: DbMode;
  readonly pglite: PGlite | null;
  readonly pool: pg.Pool | null;
  queryRaw<T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    params?: readonly unknown[]
  ): Promise<T[]>;
  close(): Promise<void>;
}

export async function createDbConnection(options: CreateDbOptions = {}): Promise<DbConnection> {
  const databaseUrl = options.databaseUrl ?? process.env['DATABASE_URL'];

  if (databaseUrl && databaseUrl.trim().length > 0) {
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      max: 10
    });
    const db = drizzleNodePg(pool, { schema }) as unknown as WesternAstroDb;
    let closed = false;

    return {
      db,
      mode: 'postgres',
      pglite: null,
      pool,
      async queryRaw<T extends Record<string, unknown> = Record<string, unknown>>(
        text: string,
        params: readonly unknown[] = []
      ): Promise<T[]> {
        const res = await pool.query<T>(text, [...params]);
        return res.rows;
      },
      async close(): Promise<void> {
        if (!closed) {
          closed = true;
          await pool.end();
        }
      }
    };
  }

  const dataDir =
    options.pgliteDataDir ?? process.env['PGLITE_DATA_DIR'] ?? './.data/pglite';

  if (dataDir !== 'memory://' && !dataDir.startsWith('idb://')) {
    const resolved = path.resolve(dataDir);
    fs.mkdirSync(resolved, { recursive: true });
  }

  const pglite = new PGlite(dataDir);
  await pglite.waitReady;
  const db = drizzlePglite(pglite, { schema }) as unknown as WesternAstroDb;
  let closed = false;

  return {
    db,
    mode: 'pglite',
    pglite,
    pool: null,
    async queryRaw<T extends Record<string, unknown> = Record<string, unknown>>(
      text: string,
      params: readonly unknown[] = []
    ): Promise<T[]> {
      const res = await pglite.query<T>(text, [...params]);
      return res.rows;
    },
    async close(): Promise<void> {
      if (!closed) {
        closed = true;
        await pglite.close();
      }
    }
  };
}
