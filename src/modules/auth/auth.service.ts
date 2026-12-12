import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { accessTokenPayloadSchema } from './auth.schemas.js';
import type { AuthUser, LoginResult } from './auth.types.js';
import { SessionsRepository } from './sessions.repository.js';
import { UsersRepository } from '../users/users.repository.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
const MILLIS_PER_SECOND = 1000;

/** Reads `jti` from a token this app just signed. Returns `null` when it is malformed. */
export function readJti(accessToken: string): string | null {
  const payloadPart = accessToken.split('.')[1];
  if (payloadPart === undefined) {
    return null;
  }
  try {
    const payload: unknown = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    const parsed = accessTokenPayloadSchema.safeParse(payload);
    return parsed.success ? parsed.data.jti : null;
  } catch {
    return null;
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly sessionsRepository: SessionsRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async login(params: { email: string; password: string }): Promise<LoginResult> {
    const found = await this.usersRepository.findCredentialsByEmail(params.email);
    // Always verify, even for an unknown email, so timing does not reveal which emails exist.
    const isPasswordValid = await this.passwordHasher.verify(params.password, found?.passwordHash);
    if (!found || !isPasswordValid || !found.user.isActive) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.usersRepository.updatePasswordHash({
        id: found.user.id,
        passwordHash: await this.passwordHasher.hash(params.password),
      });
    }

    const issued = await this.tokenService.issue(found.user.id, { method: 'password', claims: { amr: ['pwd'] } });
    const jti = readJti(issued.accessToken);
    if (jti === null) {
      throw new Error('Issued access token has no jti');
    }
    const now = new Date();
    await this.sessionsRepository.create({
      jti,
      userId: found.user.id,
      expiresAt: new Date(now.getTime() + issued.expiresIn * MILLIS_PER_SECOND),
    });
    // No scheduler yet: clean this user's dead sessions on each successful login.
    await this.sessionsRepository.deleteStaleForUser({ userId: found.user.id, now });
    return { accessToken: issued.accessToken, tokenType: 'Bearer', expiresIn: issued.expiresIn, user: found.user };
  }

  async logout(params: { jti: string }): Promise<void> {
    await this.sessionsRepository.revoke({ jti: params.jti, now: new Date() });
  }

  /** Resolves the user for verified token claims, or `null` when the session or user is no longer valid. */
  async resolveUser(params: { sub: string; jti: string }): Promise<AuthUser | null> {
    const isActive = await this.sessionsRepository.isActive({
      jti: params.jti,
      userId: params.sub,
      now: new Date(),
    });
    if (!isActive) {
      return null;
    }
    const user = await this.usersRepository.findById(params.sub);
    return user?.isActive ? user : null;
  }
}
