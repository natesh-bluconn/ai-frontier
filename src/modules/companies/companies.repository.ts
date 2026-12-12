import { Injectable } from '@nestjs/common';
import { isRecordNotFound, isUniqueViolation } from '../../common/prisma/prisma-errors.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { keysetArgs, type DecodedCursor } from '../../common/pagination/index.js';
import type { Company, Prisma } from '../../generated/prisma/client.js';
import type {
  CompanyDO,
  CompanyFilters,
  CompanyWriteResult,
  CreateCompanyData,
  UpdateCompanyData,
} from './companies.types.js';

function toDO(row: Company): CompanyDO {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    website: row.website,
    headquarters: row.headquarters,
    country: row.country,
    category: row.category,
    description: row.description,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toWhere(filters: CompanyFilters): Prisma.CompanyWhereInput {
  return {
    ...(filters.category !== undefined && { category: filters.category }),
    ...(filters.country !== undefined && { country: filters.country }),
    ...(filters.isActive !== undefined && { isActive: filters.isActive }),
  };
}

@Injectable()
export class CompaniesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Ordered by name then id. Fetch `size + 1` rows via `take`. */
  async findMany(params: { filters: CompanyFilters; cursor: DecodedCursor | null; take: number }): Promise<CompanyDO[]> {
    const { where, orderBy } = keysetArgs({ sortField: 'name', direction: 'asc', cursor: params.cursor });
    const rows = await this.prisma.company.findMany({
      where: { AND: [toWhere(params.filters), where] },
      orderBy,
      take: params.take,
    });
    return rows.map(toDO);
  }

  async count(filters: CompanyFilters): Promise<number> {
    return await this.prisma.company.count({ where: toWhere(filters) });
  }

  async findById(id: string): Promise<CompanyDO | null> {
    const row = await this.prisma.company.findUnique({ where: { id } });
    return row ? toDO(row) : null;
  }

  async existsById(id: string): Promise<boolean> {
    return (await this.prisma.company.count({ where: { id } })) > 0;
  }

  async findByNameInsensitive(name: string): Promise<CompanyDO | null> {
    const row = await this.prisma.company.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
    return row ? toDO(row) : null;
  }

  async findSlugsStartingWith(prefix: string): Promise<string[]> {
    const rows = await this.prisma.company.findMany({
      where: { slug: { startsWith: prefix } },
      select: { slug: true },
    });
    return rows.map((row) => row.slug);
  }

  async create(data: CreateCompanyData): Promise<CompanyWriteResult> {
    try {
      return { status: 'OK', company: toDO(await this.prisma.company.create({ data })) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { status: 'CONFLICT' };
      }
      throw error;
    }
  }

  async update(params: { id: string; data: UpdateCompanyData }): Promise<CompanyWriteResult> {
    try {
      return { status: 'OK', company: toDO(await this.prisma.company.update({ where: { id: params.id }, data: params.data })) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { status: 'CONFLICT' };
      }
      if (isRecordNotFound(error)) {
        return { status: 'NOT_FOUND' };
      }
      throw error;
    }
  }
}
