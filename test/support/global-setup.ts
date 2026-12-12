import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import pg from 'pg';
import { applyTestEnv } from './test-env.js';

/** Creates the test database if missing and applies all migrations to it. */
export default async function globalSetup(): Promise<void> {
  applyTestEnv();
  const testUrl = new URL(process.env.DATABASE_URL ?? '');
  const databaseName = testUrl.pathname.slice(1);

  const adminUrl = new URL(testUrl.toString());
  adminUrl.pathname = '/postgres';
  const client = new pg.Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName]);
    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE "${databaseName.replaceAll('"', '')}"`);
    }
  } finally {
    await client.end();
  }

  const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy', '--config', 'prisma7.config.ts'], {
    env: process.env,
    stdio: 'pipe',
  });
}
