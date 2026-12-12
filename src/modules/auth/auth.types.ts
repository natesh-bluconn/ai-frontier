import type { JwtClaims } from '@nestjs/authentication';
import type { UserDO } from '../users/users.types.js';

export type AuthUser = UserDO;

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
    session: JwtClaims;
    refreshTokens: false;
  }
}
