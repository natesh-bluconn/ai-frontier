import { type ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  type AuthenticationResult,
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { ROLES_METADATA_KEY } from '../../common/auth/roles.decorator.js';
import { isRoleAllowed } from '../../common/auth/roles.policy.js';
import { ROLE, type Role } from '../../common/domain/index.js';
import { AuthService } from './auth.service.js';
import type { AuthUser } from './auth.types.js';

const ADMIN_REALM = 'ai-frontier-admin';
const VALID_ROLES: readonly Role[] = Object.values(ROLE);

function isRole(value: unknown): value is Role {
  return VALID_ROLES.some((role) => role === value);
}

function readRoles(value: unknown): Role[] | undefined {
  return Array.isArray(value) ? value.filter(isRole) : undefined;
}

/**
 * The global authentication provider: verifies the bearer JWT, checks that its
 * session is still active (logout revokes it) and enforces `@Roles(...)`.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
    registry: AuthenticationRegistry,
  ) {
    super({ realm: ADMIN_REALM });
    registry.registerProvider(this);
  }

  protected async validate(claims: JwtClaims): Promise<AuthUser | null> {
    if (!claims.sub || !claims.jti) {
      return null;
    }
    return await this.authService.resolveUser({ sub: claims.sub, jti: claims.jti });
  }

  override async authenticate(
    context: ExecutionContext,
  ): Promise<AuthenticationResult<AuthUser, JwtClaims> | null> {
    const result = await super.authenticate(context);
    if (!result) {
      return null;
    }
    const requiredRoles = readRoles(
      this.reflector.getAllAndOverride(ROLES_METADATA_KEY, [context.getHandler(), context.getClass()]),
    );
    if (!isRoleAllowed({ userRole: result.user.role, requiredRoles })) {
      throw new ForbiddenException('Insufficient role');
    }
    return result;
  }
}
