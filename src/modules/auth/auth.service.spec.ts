import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { ROLE } from '../../common/domain/index.js';
import { AuthService, readJti } from './auth.service.js';
import { SessionsRepository } from './sessions.repository.js';
import { UsersRepository } from '../users/users.repository.js';
import type { UserDO } from '../users/users.types.js';

const PASSWORD = 'correct-horse-battery-staple';
const EXPIRES_IN_SECONDS = 3600;

function buildToken(jti: string): string {
  const payload = Buffer.from(JSON.stringify({ jti })).toString('base64url');
  return `header.${payload}.signature`;
}

describe('readJti', () => {
  it('reads the jti claim', () => {
    expect(readJti(buildToken('abc'))).toBe('abc');
  });

  it('returns null for a malformed token', () => {
    expect(readJti('nodots')).toBeNull();
  });

  it('returns null when the payload is not valid JSON', () => {
    const inputToken = `h.${Buffer.from('{not json').toString('base64url')}.s`;

    expect(readJti(inputToken)).toBeNull();
  });

  it('returns null when the payload has no jti', () => {
    const inputToken = `h.${Buffer.from('{"sub":"x"}').toString('base64url')}.s`;

    expect(readJti(inputToken)).toBeNull();
  });
});

describe('AuthService', () => {
  const hasher = new PasswordHasher();
  const mockUsers = { findCredentialsByEmail: vi.fn(), findById: vi.fn(), updatePasswordHash: vi.fn() };
  const mockSessions = { create: vi.fn(), isActive: vi.fn(), revoke: vi.fn(), deleteStaleForUser: vi.fn() };
  const mockTokens = { issue: vi.fn() };
  let service: AuthService;
  let inputUser: UserDO;
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await hasher.hash(PASSWORD);
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    inputUser = { id: 'user-1', email: 'a@b.test', role: ROLE.EDITOR, isActive: true, createdAt: new Date() };
    mockTokens.issue.mockResolvedValue({ accessToken: buildToken('jti-1'), expiresIn: EXPIRES_IN_SECONDS });
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersRepository, useValue: mockUsers },
        { provide: SessionsRepository, useValue: mockSessions },
        { provide: PasswordHasher, useValue: hasher },
        { provide: TokenService, useValue: mockTokens },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  it('issues a token and stores a session on valid credentials', async () => {
    mockUsers.findCredentialsByEmail.mockResolvedValue({ user: inputUser, passwordHash });

    const actual = await service.login({ email: inputUser.email, password: PASSWORD });

    expect(actual.user).toEqual(inputUser);
    expect(actual.tokenType).toBe('Bearer');
    expect(mockSessions.create).toHaveBeenCalledWith(expect.objectContaining({ jti: 'jti-1', userId: 'user-1' }));
    expect(mockSessions.deleteStaleForUser).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1' }));
  });

  it('rejects a wrong password without creating a session', async () => {
    mockUsers.findCredentialsByEmail.mockResolvedValue({ user: inputUser, passwordHash });

    await expect(service.login({ email: inputUser.email, password: 'wrong-password' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(mockSessions.create).not.toHaveBeenCalled();
    expect(mockSessions.deleteStaleForUser).not.toHaveBeenCalled();
  });

  it('rejects an unknown email with the same message', async () => {
    mockUsers.findCredentialsByEmail.mockResolvedValue(null);

    await expect(service.login({ email: 'x@y.test', password: PASSWORD })).rejects.toThrow('Invalid email or password');
  });

  it('rejects an inactive user', async () => {
    mockUsers.findCredentialsByEmail.mockResolvedValue({ user: { ...inputUser, isActive: false }, passwordHash });

    await expect(service.login({ email: inputUser.email, password: PASSWORD })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('resolves no user when the session was revoked', async () => {
    mockSessions.isActive.mockResolvedValue(false);

    const actual = await service.resolveUser({ sub: 'user-1', jti: 'jti-1' });

    expect(actual).toBeNull();
    expect(mockUsers.findById).not.toHaveBeenCalled();
  });

  it('resolves no user when the user was deactivated', async () => {
    mockSessions.isActive.mockResolvedValue(true);
    mockUsers.findById.mockResolvedValue({ ...inputUser, isActive: false });

    expect(await service.resolveUser({ sub: 'user-1', jti: 'jti-1' })).toBeNull();
  });

  it('revokes the session on logout', async () => {
    await service.logout({ jti: 'jti-1' });

    expect(mockSessions.revoke).toHaveBeenCalledWith(expect.objectContaining({ jti: 'jti-1' }));
  });
});
