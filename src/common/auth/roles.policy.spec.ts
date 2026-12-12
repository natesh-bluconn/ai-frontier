import { ROLE } from '../domain/index.js';
import { isRoleAllowed } from './roles.policy.js';

describe('isRoleAllowed', () => {
  it('allows EDITOR and ADMIN when no roles are required', () => {
    expect(isRoleAllowed({ userRole: ROLE.EDITOR, requiredRoles: undefined })).toBe(true);
    expect(isRoleAllowed({ userRole: ROLE.ADMIN, requiredRoles: [] })).toBe(true);
  });

  it('allows a listed role', () => {
    expect(isRoleAllowed({ userRole: ROLE.ADMIN, requiredRoles: [ROLE.ADMIN] })).toBe(true);
  });

  it('rejects an unlisted role', () => {
    expect(isRoleAllowed({ userRole: ROLE.EDITOR, requiredRoles: [ROLE.ADMIN] })).toBe(false);
  });
});
