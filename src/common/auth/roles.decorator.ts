import { SetMetadata } from '@nestjs/common';
import type { Role } from '../domain/index.js';

export const ROLES_METADATA_KEY = 'ai-frontier:roles';

/**
 * Narrows a route (or controller) to the listed roles. Without it, only EDITOR and ADMIN pass.
 * A method-level `@Roles` overrides (does not merge with) the controller-level one.
 */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator => SetMetadata(ROLES_METADATA_KEY, roles);
