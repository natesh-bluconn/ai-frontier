import { BadRequestException, ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CompaniesService } from '../companies/companies.service.js';
import { NewsSourcesRepository } from './news-sources.repository.js';
import { NewsSourcesService } from './news-sources.service.js';
import type { NewsSourceDO } from './news-sources.types.js';

const COMPANY_ID = '11111111-1111-4111-8111-111111111111';

function buildSource(overrides: Partial<NewsSourceDO> = {}): NewsSourceDO {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Example',
    companyId: null,
    sourceUrl: 'https://example.com/blog',
    feedUrl: 'https://example.com/feed.xml',
    sourceType: 'RSS',
    pollingIntervalMinutes: 60,
    reliabilityLevel: 1,
    isActive: true,
    lastCheckedAt: null,
    lastSuccessAt: null,
    consecutiveFailures: 0,
    config: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('NewsSourcesService', () => {
  const mockRepository = { findMany: vi.fn(), count: vi.fn(), findById: vi.fn(), findBySourceUrl: vi.fn(), create: vi.fn(), update: vi.fn() };
  const mockCompanies = { exists: vi.fn() };
  let service: NewsSourcesService;

  const inputBody = {
    name: 'Example',
    sourceUrl: 'https://Example.com/blog/?utm_source=x#top',
    feedUrl: 'https://example.com/feed.xml',
    sourceType: 'RSS' as const,
    pollingIntervalMinutes: 60,
    reliabilityLevel: 1,
    isActive: true,
    config: {},
    companyId: null,
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockRepository.findBySourceUrl.mockResolvedValue(null);
    mockRepository.create.mockImplementation(async (data: Partial<NewsSourceDO>) => ({ status: 'OK', source: buildSource(data) }));
    mockCompanies.exists.mockResolvedValue(true);
    const moduleRef = await Test.createTestingModule({
      providers: [
        NewsSourcesService,
        { provide: NewsSourcesRepository, useValue: mockRepository },
        { provide: CompaniesService, useValue: mockCompanies },
      ],
    }).compile();
    service = moduleRef.get(NewsSourcesService);
  });

  describe('create', () => {
    it('stores the normalized source URL and returns a health summary', async () => {
      const actual = await service.create(inputBody);

      expect(mockRepository.findBySourceUrl).toHaveBeenCalledWith('https://example.com/blog');
      expect(mockRepository.create).toHaveBeenCalledWith(expect.objectContaining({ sourceUrl: 'https://example.com/blog' }));
      expect(actual.health.status).toBe('NEVER_CHECKED');
    });

    it('answers 409 when the normalized URL already exists', async () => {
      mockRepository.findBySourceUrl.mockResolvedValue(buildSource());

      await expect(service.create(inputBody)).rejects.toBeInstanceOf(ConflictException);
      expect(mockRepository.create).not.toHaveBeenCalled();
    });

    it('answers 409 when a concurrent insert wins', async () => {
      mockRepository.create.mockResolvedValue({ status: 'CONFLICT' });

      await expect(service.create(inputBody)).rejects.toBeInstanceOf(ConflictException);
    });

    it('answers 422 for an unknown company', async () => {
      mockCompanies.exists.mockResolvedValue(false);

      await expect(service.create({ ...inputBody, companyId: COMPANY_ID })).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(mockRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('getById', () => {
    it('derives FAILING health from consecutive failures', async () => {
      mockRepository.findById.mockResolvedValue(buildSource({ consecutiveFailures: 10, lastCheckedAt: new Date() }));

      const actual = await service.getById('x');

      expect(actual.health).toMatchObject({ status: 'FAILING', consecutiveFailures: 10 });
    });

    it('throws NotFound for an unknown id', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(service.getById('x')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('update', () => {
    it('pauses a source with { isActive: false }', async () => {
      const inputSource = buildSource();
      mockRepository.findById.mockResolvedValue(inputSource);
      mockRepository.update.mockResolvedValue({ status: 'OK', source: buildSource({ isActive: false }) });

      const actual = await service.update({ id: 'x', body: { isActive: false } });

      expect(mockRepository.update).toHaveBeenCalledWith({
        id: 'x',
        expectedUpdatedAt: inputSource.updatedAt,
        data: { isActive: false },
      });
      expect(actual.isActive).toBe(false);
    });

    it('rejects removing the feed URL of an RSS source (validated against the merged state)', async () => {
      mockRepository.findById.mockResolvedValue(buildSource());

      await expect(service.update({ id: 'x', body: { feedUrl: null } })).rejects.toBeInstanceOf(BadRequestException);
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('rejects activating a WEBSITE draft that has no list selector', async () => {
      mockRepository.findById.mockResolvedValue(
        buildSource({ sourceType: 'WEBSITE', feedUrl: null, isActive: false, config: { note: 'verify' } }),
      );

      await expect(service.update({ id: 'x', body: { isActive: true } })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('allows activating once a list selector is supplied in the same request', async () => {
      mockRepository.findById.mockResolvedValue(buildSource({ sourceType: 'WEBSITE', feedUrl: null, isActive: false, config: {} }));
      mockRepository.update.mockResolvedValue({ status: 'OK', source: buildSource({ isActive: true }) });

      await service.update({ id: 'x', body: { isActive: true, config: { listSelector: 'a.post' } } });

      expect(mockRepository.update).toHaveBeenCalled();
    });

    it('answers 409 when the new normalized URL belongs to another source', async () => {
      mockRepository.findById.mockResolvedValue(buildSource());
      mockRepository.findBySourceUrl.mockResolvedValue(buildSource({ id: 'other' }));

      await expect(service.update({ id: 'x', body: { sourceUrl: 'https://other.example.com/' } })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('answers 409 when the source changed between read and write', async () => {
      mockRepository.findById.mockResolvedValue(buildSource());
      mockRepository.update.mockResolvedValue({ status: 'STALE' });

      await expect(service.update({ id: 'x', body: { isActive: false } })).rejects.toThrow(/modified by someone else/);
    });

    it('answers 404 for an unknown source', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(service.update({ id: 'x', body: { isActive: false } })).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
