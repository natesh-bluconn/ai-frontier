import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { deriveSourceHealth } from '../../common/domain/index.js';
import { buildPage, rowsToFetch, type Page, type PageQuery } from '../../common/pagination/index.js';
import { normalizeUrl } from '../../common/url/normalize-url.js';
import { CompaniesService } from '../companies/companies.service.js';
import { NewsSourcesRepository } from './news-sources.repository.js';
import type { CreateSourceBody, ListSourcesFilters, UpdateSourceBody } from './news-sources.schemas.js';
import type { NewsSourceDO, NewsSourceFilters, NewsSourceView, SourceHealthSummary } from './news-sources.types.js';
import { validateSourceTypeFields } from './source-config.schemas.js';

export const SOURCES_BASE_PATH = '/admin/sources';

export function summarizeHealth(source: NewsSourceDO): SourceHealthSummary {
  return {
    status: deriveSourceHealth({
      lastCheckedAt: source.lastCheckedAt,
      consecutiveFailures: source.consecutiveFailures,
    }),
    consecutiveFailures: source.consecutiveFailures,
    lastCheckedAt: source.lastCheckedAt,
    lastSuccessAt: source.lastSuccessAt,
  };
}

function toView(source: NewsSourceDO): NewsSourceView {
  return { ...source, health: summarizeHealth(source) };
}

@Injectable()
export class NewsSourcesService {
  constructor(
    private readonly newsSourcesRepository: NewsSourcesRepository,
    private readonly companiesService: CompaniesService,
  ) {}

  async list(params: { filters: ListSourcesFilters; page: PageQuery }): Promise<Page<NewsSourceView>> {
    const { filters, page } = params;
    const repositoryFilters: NewsSourceFilters = {
      sourceType: filters.type,
      companyId: filters.companyId,
      isActive: filters.isActive,
      health: filters.health,
    };
    const [rows, totalCount] = await Promise.all([
      this.newsSourcesRepository.findMany({ filters: repositoryFilters, cursor: page.cursor, take: rowsToFetch(page) }),
      this.newsSourcesRepository.count(repositoryFilters),
    ]);
    return buildPage({
      rows: rows.map(toView),
      query: page,
      totalCount,
      basePath: SOURCES_BASE_PATH,
      extraParams: {
        type: filters.type,
        companyId: filters.companyId,
        isActive: filters.isActive === undefined ? undefined : String(filters.isActive),
        health: filters.health,
      },
      getCursorFields: (source) => ({ id: source.id, sortValue: source.name }),
    });
  }

  async getById(id: string): Promise<NewsSourceView> {
    const source = await this.newsSourcesRepository.findById(id);
    if (!source) {
      throw new NotFoundException(`Source ${id} not found`);
    }
    return toView(source);
  }

  async create(body: CreateSourceBody): Promise<NewsSourceView> {
    const sourceUrl = normalizeUrl(body.sourceUrl);
    await this.assertCompanyExists(body.companyId);
    await this.assertSourceUrlFree({ sourceUrl });

    const result = await this.newsSourcesRepository.create({ ...body, sourceUrl });
    if (result.status !== 'OK') {
      throw new ConflictException(`A source with URL ${sourceUrl} already exists`);
    }
    return toView(result.source);
  }

  /** Pause and resume are PATCHes of `isActive`. Type, config and feed are re-validated together as a whole. */
  async update(params: { id: string; body: UpdateSourceBody }): Promise<NewsSourceView> {
    const { id, body } = params;
    const existing = await this.newsSourcesRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(`Source ${id} not found`);
    }

    const merged = {
      sourceType: body.sourceType ?? existing.sourceType,
      feedUrl: body.feedUrl === undefined ? existing.feedUrl : body.feedUrl,
      config: body.config ?? existing.config,
      isActive: body.isActive ?? existing.isActive,
    };
    const issues = validateSourceTypeFields(merged);
    if (issues.length > 0) {
      const message = issues.map((issue) => `${issue.path.join('.') || 'value'}: ${issue.message}`).join('; ');
      throw new BadRequestException(message);
    }

    const data = { ...body, ...(body.sourceUrl !== undefined && { sourceUrl: normalizeUrl(body.sourceUrl) }) };
    if (data.companyId !== undefined) {
      await this.assertCompanyExists(data.companyId);
    }
    if (data.sourceUrl !== undefined && data.sourceUrl !== existing.sourceUrl) {
      await this.assertSourceUrlFree({ sourceUrl: data.sourceUrl });
    }

    const result = await this.newsSourcesRepository.update({ id, expectedUpdatedAt: existing.updatedAt, data });
    if (result.status === 'STALE') {
      throw new ConflictException(`Source ${id} was modified by someone else; reload it and try again`);
    }
    if (result.status === 'CONFLICT') {
      throw new ConflictException('A source with this URL already exists');
    }
    return toView(result.source);
  }

  /** `422`: the body is well formed but refers to a company that does not exist. */
  private async assertCompanyExists(companyId: string | null): Promise<void> {
    if (companyId === null) {
      return;
    }
    if (!(await this.companiesService.exists(companyId))) {
      throw new UnprocessableEntityException(`Company ${companyId} does not exist`);
    }
  }

  private async assertSourceUrlFree(params: { sourceUrl: string }): Promise<void> {
    const existing = await this.newsSourcesRepository.findBySourceUrl(params.sourceUrl);
    if (existing) {
      throw new ConflictException(`A source with URL ${params.sourceUrl} already exists`);
    }
  }
}
