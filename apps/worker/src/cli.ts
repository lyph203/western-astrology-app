import { bootstrapSchema, createDbConnection, seedReferenceTables } from '@western-astro/db';
import { runBackfill, verifyDataQualityGates } from './etl-pipeline.js';
import { runCacheCleanup, runIntegritySync, runVersionRebuild } from './jobs.js';
import { startScheduler } from './scheduler.js';

interface ParsedCliArgs {
  readonly command: string;
  readonly fromYear: number;
  readonly toYear: number;
  readonly resume: boolean;
  readonly force: boolean;
}

function parseArgs(argv: readonly string[]): ParsedCliArgs {
  const command = argv[0] ?? 'verify';
  let fromYear = 1900;
  let toYear = 2100;
  let resume = false;
  let force = false;

  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--from' && argv[i + 1]) {
      fromYear = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--from-year' && argv[i + 1]) {
      fromYear = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--to' && argv[i + 1]) {
      toYear = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--to-year' && argv[i + 1]) {
      toYear = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--resume') {
      resume = true;
    } else if (arg === '--force') {
      force = true;
    }
  }

  return { command, fromYear, toYear, resume, force };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const conn = await createDbConnection();

  if (args.command === 'start-scheduler') {
    const scheduler = startScheduler(conn);
    const shutdown = async (signal: string): Promise<void> => {
      console.log(JSON.stringify({ event: 'WESTERN_WORKER_SHUTDOWN', signal }));
      await scheduler.stop();
      process.exit(0);
    };
    process.on('SIGINT', () => {
      void shutdown('SIGINT');
    });
    process.on('SIGTERM', () => {
      void shutdown('SIGTERM');
    });
    return;
  }

  try {
    if (args.command === 'backfill') {
      const res = await runBackfill(conn, {
        fromYear: args.fromYear,
        toYear: args.toYear,
        resume: args.resume,
        force: args.force
      });
      console.log(JSON.stringify(res));
      if (res.status === 'FAILED') {
        process.exitCode = 1;
      }
      return;
    }

    if (args.command === 'verify') {
      await bootstrapSchema(conn.db);
      await seedReferenceTables(conn.db);
      const report = await verifyDataQualityGates(conn, {
        fromYear: args.fromYear,
        toYear: args.toYear
      });
      console.log(JSON.stringify(report));
      if (!report.passed) {
        process.exitCode = 1;
      }
      return;
    }

    if (args.command === 'integrity-sync') {
      const res = await runIntegritySync(conn, {
        fromYear: args.fromYear,
        toYear: args.toYear
      });
      console.log(JSON.stringify(res));
      if (res.status === 'FAILED') {
        process.exitCode = 1;
      }
      return;
    }

    if (args.command === 'cache-cleanup') {
      const res = await runCacheCleanup(conn);
      console.log(JSON.stringify(res));
      if (res.status === 'FAILED') {
        process.exitCode = 1;
      }
      return;
    }

    if (args.command === 'version-rebuild') {
      const res = await runVersionRebuild(conn, {
        fromYear: args.fromYear,
        toYear: args.toYear
      });
      console.log(JSON.stringify(res));
      if (res.status === 'FAILED') {
        process.exitCode = 1;
      }
      return;
    }

    throw new Error(`Unknown worker command: ${args.command}`);
  } finally {
    await conn.close();
  }
}

main().catch((err) => {
  console.error('Worker fatal error:', err);
  process.exitCode = 1;
});
