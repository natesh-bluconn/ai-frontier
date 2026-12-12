import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { PrismaService } from '../../common/prisma/prisma.service.js';

const DATABASE_HEALTH_TIMEOUT = '2s';

@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly prisma: PrismaService,
  ) {}

  isHealthy(key: string): ReturnType<ReturnType<HealthIndicatorService['check']>['attempt']> {
    return this.healthIndicatorService
      .check(key)
      .attempt(async () => {
        await this.prisma.$queryRaw`SELECT 1`;
      })
      .withTimeout(DATABASE_HEALTH_TIMEOUT);
  }
}
