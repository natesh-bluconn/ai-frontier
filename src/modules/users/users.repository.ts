import { Injectable } from '@nestjs/common';
import type { User } from '../../generated/prisma/client.js';
import { normalizeEmail } from '../../common/auth/email.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { UserCredentialsDO, UserDO } from './users.types.js';

function toDO(row: User): UserDO {
  return { id: row.id, email: row.email, role: row.role, isActive: row.isActive, createdAt: row.createdAt };
}

/** The only code that reads password hashes. Everything else gets `UserDO`. */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<UserDO | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row ? toDO(row) : null;
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentialsDO | null> {
    const row = await this.prisma.user.findUnique({ where: { email: normalizeEmail(email) } });
    return row ? { user: toDO(row), passwordHash: row.passwordHash } : null;
  }

  async updatePasswordHash(params: { id: string; passwordHash: string }): Promise<void> {
    await this.prisma.user.update({ where: { id: params.id }, data: { passwordHash: params.passwordHash } });
  }
}
