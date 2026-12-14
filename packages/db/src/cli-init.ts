import { bootstrapSchema } from './bootstrap.js';
import { createDbConnection } from './client.js';
import { seedReferenceTables } from './seed-reference.js';

async function main(): Promise<void> {
  const conn = await createDbConnection();
  try {
    await bootstrapSchema(conn.db);
    const summary = await seedReferenceTables(conn.db);
    console.log(
      JSON.stringify({
        event: 'WESTERN_DB_INIT_COMPLETE',
        mode: conn.mode,
        seeded: summary
      })
    );
  } finally {
    await conn.close();
  }
}

main().catch((err) => {
  console.error('DB init failed:', err);
  process.exitCode = 1;
});
