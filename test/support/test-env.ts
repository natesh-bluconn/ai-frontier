import 'dotenv/config';

const TEST_DB_NAME = 'ai_frontier_test';
export const TEST_JWT_SECRET = 'e2e-test-secret-e2e-test-secret-0123456789';

/**
 * E2E tests always run against a dedicated database, never the dev one.
 * Uses TEST_DATABASE_URL when set, otherwise DATABASE_URL with the database name replaced.
 */
export function resolveTestDatabaseUrl(): string {
  const explicit = process.env.TEST_DATABASE_URL;
  const base = explicit ?? process.env.DATABASE_URL;
  if (!base) {
    throw new Error('DATABASE_URL or TEST_DATABASE_URL must be set to run e2e tests');
  }
  const url = new URL(base);
  if (!explicit) {
    url.pathname = `/${TEST_DB_NAME}`;
  }
  if (!url.pathname.endsWith('_test')) {
    throw new Error('Refusing to run e2e tests: the database name must end with "_test"');
  }
  return url.toString();
}

export function applyTestEnv(): void {
  process.env.DATABASE_URL = resolveTestDatabaseUrl();
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  process.env.NODE_ENV = 'test';
  // Throttling is raised so ordinary tests are never limited; throttle specs set their own limits.
  process.env.THROTTLE_LIMIT = '100000';
  process.env.LOGIN_THROTTLE_LIMIT = '100000';
}
