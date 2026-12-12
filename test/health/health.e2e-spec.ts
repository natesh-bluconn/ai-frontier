import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp } from '../support/create-test-app.js';

describe('Health and docs (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health is public and reports the database as up', async () => {
    const actual = await request(app.getHttpServer()).get('/health');

    expect(actual.status).toBe(200);
    expect(actual.body.status).toBe('ok');
    expect(actual.body.info.database.status).toBe('up');
  });

  it('serves the OpenAPI document at /docs-json', async () => {
    const actual = await request(app.getHttpServer()).get('/docs-json');

    expect(actual.status).toBe(200);
    expect(actual.body.paths['/admin/auth/login']).toBeDefined();
  });

  it('serves Swagger UI at /docs', async () => {
    const actual = await request(app.getHttpServer()).get('/docs');

    expect(actual.status).toBe(200);
  });

  it('applies CORS for configured origins', async () => {
    const actual = await request(app.getHttpServer()).get('/health').set('Origin', 'http://localhost:5173');

    expect(actual.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('returns the standard error shape for unknown routes', async () => {
    const actual = await request(app.getHttpServer()).get('/nope');

    expect(actual.status).toBe(404);
    expect(actual.body).toMatchObject({ statusCode: 404, error: 'Not Found' });
  });
});
