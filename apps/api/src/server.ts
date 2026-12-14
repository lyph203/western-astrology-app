import { createApp } from './app.js';

async function start(): Promise<void> {
  const port = Number(process.env['PORT'] ?? 3002);
  const host = process.env['HOST'] ?? '127.0.0.1';

  const { app, conn } = await createApp({
    logger: process.env['LOG_LEVEL'] === 'debug'
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(JSON.stringify({ event: 'WESTERN_API_SHUTDOWN', signal }));
    try {
      await app.close();
    } finally {
      await conn.close();
    }
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  await app.listen({ port, host });
  console.log(
    JSON.stringify({
      event: 'WESTERN_API_LISTENING',
      host,
      port,
      dbMode: conn.mode
    })
  );
}

start().catch((err) => {
  console.error('Failed to start Western Astrology API:', err);
  process.exit(1);
});
