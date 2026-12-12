import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CompaniesRepository } from './companies.repository.js';
import { CompaniesService } from './companies.service.js';
import type { CompanyDO } from './companies.types.js';

function buildCompany(overrides: Partial<CompanyDO> = {}): CompanyDO {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Acme',
    slug: 'acme',
    website: null,
    headquarters: null,
    country: null,
    category: 'AI_LAB',
    description: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('CompaniesService', () => {
  const mockRepository = {
    findMany: vi.fn(),
    count: vi.fn(),
    findById: vi.fn(),
    existsById: vi.fn(),
    findByNameInsensitive: vi.fn(),
    findSlugsStartingWith: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  let service: CompaniesService;
  const inputBody = { name: 'Acme', website: null, headquarters: null, country: null, category: 'AI_LAB' as const, description: null, isActive: true };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockRepository.findByNameInsensitive.mockResolvedValue(null);
    mockRepository.findSlugsStartingWith.mockResolvedValue([]);
    mockRepository.create.mockImplementation(async (data: Partial<CompanyDO>) => ({ status: 'OK', company: buildCompany(data) }));
    const moduleRef = await Test.createTestingModule({
      providers: [CompaniesService, { provide: CompaniesRepository, useValue: mockRepository }],
    }).compile();
    service = moduleRef.get(CompaniesService);
  });

  it('generates a slug from the name', async () => {
    await service.create({ ...inputBody, name: 'Google DeepMind' });

    expect(mockRepository.create).toHaveBeenCalledWith(expect.objectContaining({ slug: 'google-deepmind' }));
  });

  it('adds a numeric suffix when the slug is taken by a different name', async () => {
    mockRepository.findSlugsStartingWith.mockResolvedValue(['acme', 'acme-2', 'acme-labs']);

    await service.create({ ...inputBody, name: 'ACME!' });

    expect(mockRepository.create).toHaveBeenCalledWith(expect.objectContaining({ slug: 'acme-3' }));
  });

  it('answers 409 for a duplicate name', async () => {
    mockRepository.findByNameInsensitive.mockResolvedValue(buildCompany({ name: 'ACME' }));

    await expect(service.create(inputBody)).rejects.toBeInstanceOf(ConflictException);
    expect(mockRepository.create).not.toHaveBeenCalled();
  });

  it('retries with a fresh slug when a concurrent insert takes it', async () => {
    mockRepository.create
      .mockResolvedValueOnce({ status: 'CONFLICT' })
      .mockImplementationOnce(async (data: Partial<CompanyDO>) => ({ status: 'OK', company: buildCompany(data) }));
    mockRepository.findSlugsStartingWith.mockResolvedValueOnce([]).mockResolvedValueOnce(['acme']);

    await service.create(inputBody);

    expect(mockRepository.create).toHaveBeenCalledTimes(2);
    expect(mockRepository.create).toHaveBeenLastCalledWith(expect.objectContaining({ slug: 'acme-2' }));
  });

  it('gives up with 409 after repeated conflicts', async () => {
    mockRepository.create.mockResolvedValue({ status: 'CONFLICT' });

    await expect(service.create(inputBody)).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not treat renaming a company to its own name as a duplicate', async () => {
    mockRepository.findByNameInsensitive.mockResolvedValue(buildCompany({ id: 'same' }));
    mockRepository.update.mockResolvedValue({ status: 'OK', company: buildCompany({ id: 'same', name: 'ACME' }) });

    const actual = await service.update({ id: 'same', body: { name: 'ACME' } });

    expect(actual.name).toBe('ACME');
  });

  it('answers 404 when updating an unknown company', async () => {
    mockRepository.update.mockResolvedValue({ status: 'NOT_FOUND' });

    await expect(service.update({ id: 'x', body: { isActive: false } })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers 404 for an unknown id', async () => {
    mockRepository.findById.mockResolvedValue(null);

    await expect(service.getById('x')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('keeps filters in links.next', async () => {
    const rows = [buildCompany({ id: 'a', name: 'A' }), buildCompany({ id: '11111111-1111-4111-8111-111111111112', name: 'B' })];
    mockRepository.findMany.mockResolvedValue(rows);
    mockRepository.count.mockResolvedValue(2);

    const actual = await service.list({
      filters: { category: 'AI_LAB', isActive: true },
      page: { size: 1, cursor: null },
    });

    expect(actual.data).toHaveLength(1);
    expect(actual.links.next).toContain('category=AI_LAB');
    expect(actual.links.next).toContain('isActive=true');
  });
});
