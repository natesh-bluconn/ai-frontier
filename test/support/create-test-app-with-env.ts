import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';

export interface TestAppWithEnv {
  app: INestApplication<App>;
  close: () => Promise<void>;
}

/**
 * Boots the app with extra env vars. `ConfigModule.forRoot` runs when `AppModule` is imported,
 * so the modules are re-imported after the env is set. The env is restored on `close()`.
 */
export async function createTestAppWithEnv(env: Record<string, string>): Promise<TestAppWithEnv> {
  const previous = new Map(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  vi.resetModules();
  const { createTestApp } = await import('./create-test-app.js');
  const app = await createTestApp();
  return {
    app,
    close: async () => {
      await app.close();
      for (const [key, value] of previous) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    },
  };
}
