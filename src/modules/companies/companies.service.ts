import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { buildPage, rowsToFetch, type Page, type PageQuery } from '../../common/pagination/index.js';
import { pickFreeSlug, slugify } from '../../common/text/slugify.js';
import { CompaniesRepository } from './companies.repository.js';
import type { CreateCompanyBody, ListCompaniesFilters, UpdateCompanyBody } from './companies.schemas.js';
import type { CompanyDO } from './companies.types.js';

export const COMPANIES_BASE_PATH = '/admin/companies';
const MAX_SLUG_ATTEMPTS = 3;

@Injectable()
export class CompaniesService {
  constructor(private readonly companiesRepository: CompaniesRepository) {}

  async list(params: { filters: ListCompaniesFilters; page: PageQuery }): Promise<Page<CompanyDO>> {
    const { filters, page } = params;
    const [rows, totalCount] = await Promise.all([
      this.companiesRepository.findMany({ filters, cursor: page.cursor, take: rowsToFetch(page) }),
      this.companiesRepository.count(filters),
    ]);
    return buildPage({
      rows,
      query: page,
      totalCount,
      basePath: COMPANIES_BASE_PATH,
      extraParams: {
        category: filters.category,
        country: filters.country,
        isActive: filters.isActive === undefined ? undefined : String(filters.isActive),
      },
      getCursorFields: (company) => ({ id: company.id, sortValue: company.name }),
    });
  }

  async getById(id: string): Promise<CompanyDO> {
    const company = await this.companiesRepository.findById(id);
    if (!company) {
      throw new NotFoundException(`Company ${id} not found`);
    }
    return company;
  }

  async create(body: CreateCompanyBody): Promise<CompanyDO> {
    await this.assertNameFree({ name: body.name });

    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
      const slug = await this.generateSlug(body.name);
      const result = await this.companiesRepository.create({ ...body, slug });
      if (result.status === 'OK') {
        return result.company;
      }
      // A unique violation: either a concurrent request took the name, or the slug. Re-check, then retry.
      await this.assertNameFree({ name: body.name });
    }
    throw new ConflictException(
      `Could not allocate a unique slug for "${body.name}" after ${MAX_SLUG_ATTEMPTS} attempts because of concurrent creates; please retry`,
    );
  }

  /**
   * Deactivating a company (`isActive: false`) does NOT cascade: its sources keep their own `isActive`.
   * Pausing sources is a separate, explicit action.
   */
  async update(params: { id: string; body: UpdateCompanyBody }): Promise<CompanyDO> {
    const { id, body } = params;
    if (body.name !== undefined) {
      await this.assertNameFree({ name: body.name, exceptId: id });
    }
    const result = await this.companiesRepository.update({ id, data: body });
    if (result.status === 'NOT_FOUND') {
      throw new NotFoundException(`Company ${id} not found`);
    }
    if (result.status === 'CONFLICT') {
      throw new ConflictException('A company with this name already exists');
    }
    return result.company;
  }

  /** Whether a company exists. Used by the sources module to validate `companyId`. */
  async exists(id: string): Promise<boolean> {
    return await this.companiesRepository.existsById(id);
  }

  private async assertNameFree(params: { name: string; exceptId?: string }): Promise<void> {
    const existing = await this.companiesRepository.findByNameInsensitive(params.name);
    if (existing && existing.id !== params.exceptId) {
      throw new ConflictException(`A company named "${existing.name}" already exists`);
    }
  }

  private async generateSlug(name: string): Promise<string> {
    const base = slugify(name);
    const taken = await this.companiesRepository.findSlugsStartingWith(base);
    return pickFreeSlug({ base, takenSlugs: new Set(taken) });
  }
}
