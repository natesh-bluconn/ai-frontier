import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/common/http/configure-app.js';

export async function createTestApp(extraModules: Type[] = []): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule, ...extraModules] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}
