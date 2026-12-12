import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { INestApplication } from '@nestjs/common';
import type { Role } from '../../src/common/domain/index.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createTestUser, TEST_PASSWORD } from './test-users.js';

function readToken(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('data' in body)) {
    return null;
  }
  const data = body.data;
  if (typeof data !== 'object' || data === null || !('accessToken' in data)) {
    return null;
  }
  return typeof data.accessToken === 'string' ? data.accessToken : null;
}

/** Creates a user with the role and returns a bearer token for it. */
export async function createUserAndLogin(params: {
  app: INestApplication<App>;
  prisma: PrismaClient;
  email: string;
  role: Role;
}): Promise<string> {
  await createTestUser({ prisma: params.prisma, email: params.email, role: params.role });
  const response = await request(params.app.getHttpServer())
    .post('/admin/auth/login')
    .send({ email: params.email, password: TEST_PASSWORD });
  const token = readToken(response.body);
  if (token === null) {
    throw new Error(`Login failed for ${params.email}: ${response.status}`);
  }
  return token;
}
