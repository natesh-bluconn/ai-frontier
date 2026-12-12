import { ROLE, type Role } from '../domain/index.js';

/** Roles allowed on a route with no `@Roles(...)`: an explicit allow-list, not "any authenticated user". */
export const DEFAULT_ALLOWED_ROLES: readonly Role[] = [ROLE.EDITOR, ROLE.ADMIN];

/**
 * Pure role check. `requiredRoles` comes from `@Roles(...)` read with `getAllAndOverride`
 * (handler first, then class): a method-level `@Roles` REPLACES the class-level one, it is not merged.
 * With no `@Roles` at all, only `DEFAULT_ALLOWED_ROLES` pass.
 */
export function isRoleAllowed(params: { userRole: Role; requiredRoles: readonly Role[] | undefined }): boolean {
  const { userRole, requiredRoles } = params;
  const allowed = requiredRoles === undefined || requiredRoles.length === 0 ? DEFAULT_ALLOWED_ROLES : requiredRoles;
  return allowed.includes(userRole);
}
