import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';

@Injectable()
export class SessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(params: { jti: string; userId: string; expiresAt: Date }): Promise<void> {
    await this.prisma.authSession.create({ data: params });
  }

  async isActive(params: { jti: string; userId: string; now: Date }): Promise<boolean> {
    const count = await this.prisma.authSession.count({
      where: { jti: params.jti, userId: params.userId, revokedAt: null, expiresAt: { gt: params.now } },
    });
    return count > 0;
  }

  async revoke(params: { jti: string; now: Date }): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { jti: params.jti, revokedAt: null },
      data: { revokedAt: params.now },
    });
  }

  /** Housekeeping: drops a user's sessions that are expired or revoked. */
  async deleteStaleForUser(params: { userId: string; now: Date }): Promise<void> {
    await this.prisma.authSession.deleteMany({
      where: { userId: params.userId, OR: [{ expiresAt: { lt: params.now } }, { revokedAt: { not: null } }] },
    });
  }
}
