import type { Role } from '../../common/domain/index.js';

export interface UserDO {
  id: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
}

export interface UserCredentialsDO {
  user: UserDO;
  passwordHash: string;
}
