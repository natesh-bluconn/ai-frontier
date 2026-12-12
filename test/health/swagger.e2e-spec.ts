import request from 'supertest';
import { createTestAppWithEnv } from '../support/create-test-app-with-env.js';

describe('Swagger toggle (e2e)', () => {
  it('serves /docs and /docs-json when SWAGGER_ENABLED=true', async () => {
    const { app, close } = await createTestAppWithEnv({ SWAGGER_ENABLED: 'true' });

    const docs = await request(app.getHttpServer()).get('/docs');
    const json = await request(app.getHttpServer()).get('/docs-json');
    await close();

    expect(docs.status).toBe(200);
    expect(json.status).toBe(200);
  });

  it('does not mount /docs or /docs-json when SWAGGER_ENABLED=false', async () => {
    const { app, close } = await createTestAppWithEnv({ SWAGGER_ENABLED: 'false' });

    const docs = await request(app.getHttpServer()).get('/docs');
    const json = await request(app.getHttpServer()).get('/docs-json');
    await close();

    expect(docs.status).toBe(404);
    expect(json.status).toBe(404);
  });
});
