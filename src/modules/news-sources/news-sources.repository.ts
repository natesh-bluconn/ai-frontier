import { Injectable, Logger } from '@nestjs/common';
import { SOURCE_HEALTH_RULES, type SourceHealth } from '../../common/domain/index.js';
import { keysetArgs, type DecodedCursor } from '../../common/pagination/index.js';
import { isRecordNotFound, isUniqueViolation, toInputJson } from '../../common/prisma/prisma-errors.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { NewsSource, Prisma } from '../../generated/prisma/client.js';
import { z } from 'zod';
import type {
  CreateNewsSourceData,
  NewsSourceDO,
  NewsSourceFilters,
  NewsSourceWriteResult,
  UpdateNewsSourceData,
} from './news-sources.types.js';

const configRecordSchema = z.record(z.string(), z.unknown());

const logger = new Logger('NewsSourcesRepository');

function toDO(row: NewsSource): NewsSourceDO {
  const config = configRecordSchema.safeParse(row.config);
  if (!config.success) {
    // Config is validated on every write, so this means corrupted data. Never hide it behind `{}`.
    logger.error(`Source ${row.id} has a config that is not a JSON object`);
    throw new Error(`Source ${row.id} has an invalid config`);
  }
  return {
    id: row.id,
    name: row.name,
    companyId: row.companyId,
    sourceUrl: row.sourceUrl,
    feedUrl: row.feedUrl,
    sourceType: row.sourceType,
    pollingIntervalMinutes: row.pollingIntervalMinutes,
    reliabilityLevel: row.reliabilityLevel,
    isActive: row.isActive,
    lastCheckedAt: row.lastCheckedAt,
    lastSuccessAt: row.lastSuccessAt,
    consecutiveFailures: row.consecutiveFailures,
    config: config.data,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The same `SOURCE_HEALTH_RULES` that `deriveSourceHealth` uses, as a database condition. */
function healthWhere(health: SourceHealth): Prisma.NewsSourceWhereInput {
  const rule = SOURCE_HEALTH_RULES[health];
  return {
    consecutiveFailures: { gte: rule.minFailures, ...(rule.maxFailures !== null && { lt: rule.maxFailures }) },
    ...(rule.wasChecked !== undefined && { lastCheckedAt: rule.wasChecked ? { not: null } : null }),
  };
}

function toWhere(filters: NewsSourceFilters): Prisma.NewsSourceWhereInput {
  return {
    ...(filters.sourceType !== undefined && { sourceType: filters.sourceType }),
    ...(filters.companyId !== undefined && { companyId: filters.companyId }),
    ...(filters.isActive !== undefined && { isActive: filters.isActive }),
    ...(filters.health !== undefined && healthWhere(filters.health)),
  };
}

function toWriteData(data: UpdateNewsSourceData): Prisma.NewsSourceUncheckedUpdateInput {
  const { config, ...rest } = data;
  return { ...rest, ...(config !== undefined && { config: toInputJson(config) }) };
}

@Injectable()
export class NewsSourcesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Ordered by name then id. Fetch `size + 1` rows via `take`. */
  async findMany(params: {
    filters: NewsSourceFilters;
    cursor: DecodedCursor | null;
    take: number;
  }): Promise<NewsSourceDO[]> {
    const { where, orderBy } = keysetArgs({ sortField: 'name', direction: 'asc', cursor: params.cursor });
    const rows = await this.prisma.newsSource.findMany({
      where: { AND: [toWhere(params.filters), where] },
      orderBy,
      take: params.take,
    });
    return rows.map(toDO);
  }

  async count(filters: NewsSourceFilters): Promise<number> {
    return await this.prisma.newsSource.count({ where: toWhere(filters) });
  }

  async findById(id: string): Promise<NewsSourceDO | null> {
    const row = await this.prisma.newsSource.findUnique({ where: { id } });
    return row ? toDO(row) : null;
  }

  async findBySourceUrl(sourceUrl: string): Promise<NewsSourceDO | null> {
    const row = await this.prisma.newsSource.findUnique({ where: { sourceUrl } });
    return row ? toDO(row) : null;
  }

  async create(data: CreateNewsSourceData): Promise<NewsSourceWriteResult> {
    try {
      const row = await this.prisma.newsSource.create({ data: { ...data, config: toInputJson(data.config) } });
      return { status: 'OK', source: toDO(row) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { status: 'CONFLICT' };
      }
      throw error;
    }
  }

  /**
   * Optimistic update: only writes if `updatedAt` still equals `expectedUpdatedAt` (the value the caller
   * read). Returns `STALE` when another write got in between, or when the row is gone.
   */
  async update(params: { id: string; expectedUpdatedAt: Date; data: UpdateNewsSourceData }): Promise<NewsSourceWriteResult> {
    try {
      const row = await this.prisma.newsSource.update({
        where: { id: params.id, updatedAt: params.expectedUpdatedAt },
        data: toWriteData(params.data),
      });
      return { status: 'OK', source: toDO(row) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { status: 'CONFLICT' };
      }
      if (isRecordNotFound(error)) {
        return { status: 'STALE' };
      }
      throw error;
    }
  }
}
