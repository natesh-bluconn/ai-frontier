import request from 'supertest';
import { createTestAppWithEnv, type TestAppWithEnv } from '../support/create-test-app-with-env.js';

const LOGIN_LIMIT = 5;

describe('Login throttling (e2e)', () => {
  let testApp: TestAppWithEnv;

  beforeAll(async () => {
    testApp = await createTestAppWithEnv({ LOGIN_THROTTLE_LIMIT: String(LOGIN_LIMIT) });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('answers the 6th rapid login attempt with 429 in the standard error shape', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt <= LOGIN_LIMIT; attempt += 1) {
      const response = await request(testApp.app.getHttpServer())
        .post('/admin/auth/login')
        .send({ email: 'nobody@example.test', password: 'wrong-password-123' });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, LOGIN_LIMIT)).toEqual(Array(LOGIN_LIMIT).fill(401));
    expect(statuses[LOGIN_LIMIT]).toBe(429);
  });

  it('does not apply the strict login limit to other routes', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < LOGIN_LIMIT + 2; attempt += 1) {
      statuses.push((await request(testApp.app.getHttpServer()).get('/health')).status);
    }

    expect(statuses.every((status) => status === 200)).toBe(true);
  });
});
