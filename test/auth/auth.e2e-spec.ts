import { Controller, Get, type INestApplication, Module } from '@nestjs/common';
import { JwtSigner } from '@nestjs/authentication';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { Roles } from '../../src/common/auth/roles.decorator.js';
import { JWT_AUDIENCE, JWT_ISSUER } from '../../src/common/auth/jwt.constants.js';
import { ROLE } from '../../src/common/domain/index.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { TEST_JWT_SECRET } from '../support/test-env.js';
import { createTestApp } from '../support/create-test-app.js';
import { createTestPrisma, createTestUser, resetAuthTables, TEST_PASSWORD } from '../support/test-users.js';

// Test-only routes: not part of the production app.
@Controller('admin/test-only')
class TestOnlyController {
  @Get('admin-only')
  @Roles(ROLE.ADMIN)
  adminOnly(): { ok: true } {
    return { ok: true };
  }

  @Get('any-user')
  anyUser(): { ok: true } {
    return { ok: true };
  }
}

@Module({ controllers: [TestOnlyController] })
class TestOnlyModule {}

interface LoginBodyResponse {
  data: { accessToken: string };
}

function isLoginBody(value: unknown): value is LoginBodyResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'data' in value &&
    typeof value.data === 'object' &&
    value.data !== null &&
    'accessToken' in value.data &&
    typeof value.data.accessToken === 'string'
  );
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaClient;

  const adminEmail = 'admin@example.test';
  const editorEmail = 'editor@example.test';

  async function login(params: { email: string; password: string }): Promise<request.Response> {
    return await request(app.getHttpServer()).post('/admin/auth/login').send(params);
  }

  async function loginToken(email: string): Promise<string> {
    const response = await login({ email, password: TEST_PASSWORD });
    if (!isLoginBody(response.body)) {
      throw new Error(`Login failed with status ${response.status}`);
    }
    return response.body.data.accessToken;
  }

  beforeAll(async () => {
    prisma = createTestPrisma();
    await resetAuthTables(prisma);
    await createTestUser({ prisma, email: adminEmail, role: ROLE.ADMIN });
    await createTestUser({ prisma, email: editorEmail, role: ROLE.EDITOR });
    await createTestUser({ prisma, email: 'inactive@example.test', role: ROLE.ADMIN, isActive: false });
    app = await createTestApp([TestOnlyModule]);
  });

  afterAll(async () => {
    await app.close();
    await resetAuthTables(prisma);
    await prisma.$disconnect();
  });

  describe('POST /admin/auth/login', () => {
    it('returns a bearer token and the user on valid credentials', async () => {
      const actual = await login({ email: adminEmail, password: TEST_PASSWORD });

      expect(actual.status).toBe(200);
      expect(actual.body.data.tokenType).toBe('Bearer');
      expect(actual.body.data.user).toMatchObject({ email: adminEmail, role: ROLE.ADMIN });
      expect(actual.body.data.user.passwordHash).toBeUndefined();
    });

    it('answers a wrong password and an unknown email identically', async () => {
      const wrongPassword = await login({ email: adminEmail, password: 'wrong-password-123' });
      const unknownEmail = await login({ email: 'nobody@example.test', password: 'wrong-password-123' });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it('rejects an inactive user with the same 401', async () => {
      const actual = await login({ email: 'inactive@example.test', password: TEST_PASSWORD });

      expect(actual.status).toBe(401);
      expect(actual.body.message).toBe('Invalid email or password');
    });

    it('returns the standard 400 error shape on an invalid body', async () => {
      const actual = await request(app.getHttpServer()).post('/admin/auth/login').send({ email: 'not-an-email' });

      expect(actual.status).toBe(400);
      expect(actual.body).toEqual({
        statusCode: 400,
        error: 'Bad Request',
        message: expect.any(String),
      });
    });
  });

  describe('GET /admin/auth/me', () => {
    it('returns 401 without a token in the standard shape', async () => {
      const actual = await request(app.getHttpServer()).get('/admin/auth/me');

      expect(actual.status).toBe(401);
      expect(actual.body).toMatchObject({ statusCode: 401, error: 'Unauthorized' });
    });

    it('returns 401 for a garbage token', async () => {
      const actual = await request(app.getHttpServer()).get('/admin/auth/me').set('Authorization', 'Bearer nope');

      expect(actual.status).toBe(401);
    });

    it('returns the current user for a valid token', async () => {
      const inputToken = await loginToken(editorEmail);

      const actual = await request(app.getHttpServer())
        .get('/admin/auth/me')
        .set('Authorization', `Bearer ${inputToken}`);

      expect(actual.status).toBe(200);
      expect(actual.body.data).toMatchObject({ email: editorEmail, role: ROLE.EDITOR });
    });
  });

  describe('roles', () => {
    it('returns 401 on a protected route without a token', async () => {
      const actual = await request(app.getHttpServer()).get('/admin/test-only/any-user');

      expect(actual.status).toBe(401);
    });

    it('lets any authenticated user through a route without @Roles', async () => {
      const inputToken = await loginToken(editorEmail);

      const actual = await request(app.getHttpServer())
        .get('/admin/test-only/any-user')
        .set('Authorization', `Bearer ${inputToken}`);

      expect(actual.status).toBe(200);
    });

    it('returns 403 for an EDITOR on an ADMIN-only route', async () => {
      const inputToken = await loginToken(editorEmail);

      const actual = await request(app.getHttpServer())
        .get('/admin/test-only/admin-only')
        .set('Authorization', `Bearer ${inputToken}`);

      expect(actual.status).toBe(403);
      expect(actual.body).toMatchObject({ statusCode: 403, error: 'Forbidden' });
    });

    it('lets an ADMIN through an ADMIN-only route', async () => {
      const inputToken = await loginToken(adminEmail);

      const actual = await request(app.getHttpServer())
        .get('/admin/test-only/admin-only')
        .set('Authorization', `Bearer ${inputToken}`);

      expect(actual.status).toBe(200);
    });
  });

  describe('POST /admin/auth/logout', () => {
    it('invalidates the token server-side', async () => {
      const inputToken = await loginToken(adminEmail);
      const otherToken = await loginToken(adminEmail);

      const logout = await request(app.getHttpServer())
        .post('/admin/auth/logout')
        .set('Authorization', `Bearer ${inputToken}`);
      const afterLogout = await request(app.getHttpServer())
        .get('/admin/auth/me')
        .set('Authorization', `Bearer ${inputToken}`);
      const otherSession = await request(app.getHttpServer())
        .get('/admin/auth/me')
        .set('Authorization', `Bearer ${otherToken}`);

      expect(logout.status).toBe(204);
      expect(afterLogout.status).toBe(401);
      expect(otherSession.status).toBe(200);
    });

    it('returns 401 without a token', async () => {
      const actual = await request(app.getHttpServer()).post('/admin/auth/logout');

      expect(actual.status).toBe(401);
    });
  });

  describe('token edge cases', () => {
    const MS_PER_HOUR = 3_600_000;
    const edgeEmail = 'edge@example.test';
    let edgeUserId: string;

    function signer(overrides: { key?: string; issuer?: string; audience?: string; now?: () => number } = {}): JwtSigner {
      return new JwtSigner({
        key: overrides.key ?? TEST_JWT_SECRET,
        issuer: overrides.issuer ?? JWT_ISSUER,
        audience: overrides.audience ?? JWT_AUDIENCE,
        ttl: '15m',
        now: overrides.now,
      });
    }

    async function meWith(token: string): Promise<request.Response> {
      return await request(app.getHttpServer()).get('/admin/auth/me').set('Authorization', `Bearer ${token}`);
    }

    async function withSession(params: { jti: string }): Promise<void> {
      await prisma.authSession.create({
        data: { jti: params.jti, userId: edgeUserId, expiresAt: new Date(Date.now() + MS_PER_HOUR) },
      });
    }

    beforeAll(async () => {
      await createTestUser({ prisma, email: edgeEmail, role: ROLE.ADMIN });
      const user = await prisma.user.findUniqueOrThrow({ where: { email: edgeEmail } });
      edgeUserId = user.id;
    });

    it('accepts a correctly signed token that has a session (control)', async () => {
      await withSession({ jti: 'edge-ok' });
      const inputToken = signer().sign({ sub: edgeUserId, jti: 'edge-ok' });

      expect((await meWith(inputToken)).status).toBe(200);
    });

    it('rejects an expired token', async () => {
      await withSession({ jti: 'edge-expired' });
      const inputToken = signer({ now: () => Date.now() - MS_PER_HOUR }).sign({ sub: edgeUserId, jti: 'edge-expired' });

      expect((await meWith(inputToken)).status).toBe(401);
    });

    it('rejects a token signed with the wrong secret', async () => {
      await withSession({ jti: 'edge-secret' });
      const inputToken = signer({ key: 'another-secret-another-secret-0123456789' }).sign({
        sub: edgeUserId,
        jti: 'edge-secret',
      });

      expect((await meWith(inputToken)).status).toBe(401);
    });

    it('rejects a wrong issuer and a wrong audience', async () => {
      await withSession({ jti: 'edge-iss' });
      const wrongIssuer = signer({ issuer: 'someone-else' }).sign({ sub: edgeUserId, jti: 'edge-iss' });
      const wrongAudience = signer({ audience: 'another-audience' }).sign({ sub: edgeUserId, jti: 'edge-iss' });

      expect((await meWith(wrongIssuer)).status).toBe(401);
      expect((await meWith(wrongAudience)).status).toBe(401);
    });

    it('rejects an unsigned token with alg "none"', async () => {
      await withSession({ jti: 'edge-none' });
      const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
      const now = Math.floor(Date.now() / 1000);
      const inputToken = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
        sub: edgeUserId,
        jti: 'edge-none',
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
        iat: now,
        exp: now + 600,
      })}.`;

      expect((await meWith(inputToken)).status).toBe(401);
    });

    it('rejects a validly signed token that has no session row', async () => {
      const inputToken = signer().sign({ sub: edgeUserId, jti: 'edge-no-session' });

      expect((await meWith(inputToken)).status).toBe(401);
    });

    it('rejects an old token after the user is deactivated', async () => {
      const inputToken = await loginToken(edgeEmail);
      expect((await meWith(inputToken)).status).toBe(200);

      await prisma.user.update({ where: { id: edgeUserId }, data: { isActive: false } });
      const actual = await meWith(inputToken);
      await prisma.user.update({ where: { id: edgeUserId }, data: { isActive: true } });

      expect(actual.status).toBe(401);
    });

    it('applies a role change to an old token: demoted ADMIN gets 403 on an admin-only route', async () => {
      const inputToken = await loginToken(edgeEmail);
      const before = await request(app.getHttpServer())
        .get('/admin/test-only/admin-only')
        .set('Authorization', `Bearer ${inputToken}`);

      await prisma.user.update({ where: { id: edgeUserId }, data: { role: ROLE.EDITOR } });
      const after = await request(app.getHttpServer())
        .get('/admin/test-only/admin-only')
        .set('Authorization', `Bearer ${inputToken}`);
      await prisma.user.update({ where: { id: edgeUserId }, data: { role: ROLE.ADMIN } });

      expect(before.status).toBe(200);
      expect(after.status).toBe(403);
    });

    it('deletes the user\'s expired and revoked sessions on a successful login', async () => {
      await prisma.authSession.create({
        data: { jti: 'stale-expired', userId: edgeUserId, expiresAt: new Date(Date.now() - MS_PER_HOUR) },
      });
      await prisma.authSession.create({
        data: { jti: 'stale-revoked', userId: edgeUserId, expiresAt: new Date(Date.now() + MS_PER_HOUR), revokedAt: new Date() },
      });

      await loginToken(edgeEmail);

      const remaining = await prisma.authSession.findMany({ where: { jti: { in: ['stale-expired', 'stale-revoked'] } } });
      expect(remaining).toEqual([]);
    });
  });
});
