import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../../common/auth/roles.decorator.js';
import { COMPANY_CATEGORY, ROLE } from '../../common/domain/index.js';
import { toOpenApiSchema } from '../../common/http/openapi-schema.js';
import { idParamSchema } from '../../common/http/params.js';
import { createPageQuerySchema, type Page, type PageQuery } from '../../common/pagination/index.js';
import {
  createCompanyBodySchema,
  listCompaniesFiltersSchema,
  updateCompanyBodySchema,
  type CreateCompanyBody,
  type ListCompaniesFilters,
  type UpdateCompanyBody,
} from './companies.schemas.js';
import { CompaniesService } from './companies.service.js';
import type { CompanyDO } from './companies.types.js';

@ApiTags('companies')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@Controller('admin/companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  @Roles(ROLE.EDITOR, ROLE.ADMIN)
  @ApiOperation({ summary: 'List companies (cursor pagination, ordered by name)' })
  @ApiQuery({ name: 'category', required: false, enum: Object.values(COMPANY_CATEGORY) })
  @ApiQuery({ name: 'country', required: false, description: 'ISO 3166-1 alpha-2' })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'page[size]', required: false, type: Number })
  @ApiQuery({ name: 'page[cursor]', required: false, type: String })
  @ApiOkResponse({ description: '{ data: Company[], links: { next }, totalCount }' })
  @ApiForbiddenResponse({ description: 'Wrong role' })
  async list(
    @Query({ schema: listCompaniesFiltersSchema }) filters: ListCompaniesFilters,
    @Query({ schema: createPageQuerySchema('string') }) page: PageQuery,
  ): Promise<Page<CompanyDO>> {
    return await this.companiesService.list({ filters, page });
  }

  @Post()
  @Roles(ROLE.ADMIN)
  @ApiOperation({ summary: 'Create a company (slug is generated from the name)' })
  @ApiBody({ schema: toOpenApiSchema(createCompanyBodySchema) })
  @ApiCreatedResponse({ description: '{ data: Company }' })
  @ApiConflictResponse({ description: 'A company with this name already exists' })
  @ApiForbiddenResponse({ description: 'ADMIN only' })
  async create(@Body({ schema: createCompanyBodySchema }) body: CreateCompanyBody): Promise<{ data: CompanyDO }> {
    return { data: await this.companiesService.create(body) };
  }

  @Get(':id')
  @Roles(ROLE.EDITOR, ROLE.ADMIN)
  @ApiOperation({ summary: 'Company detail' })
  @ApiOkResponse({ description: '{ data: Company }' })
  @ApiNotFoundResponse({ description: 'Unknown company' })
  async getById(@Param('id', { schema: idParamSchema }) id: string): Promise<{ data: CompanyDO }> {
    return { data: await this.companiesService.getById(id) };
  }

  @Patch(':id')
  @Roles(ROLE.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a company; deactivate with { "isActive": false }' })
  @ApiBody({ schema: toOpenApiSchema(updateCompanyBodySchema) })
  @ApiOkResponse({ description: '{ data: Company }' })
  @ApiNotFoundResponse({ description: 'Unknown company' })
  @ApiConflictResponse({ description: 'A company with this name already exists' })
  @ApiForbiddenResponse({ description: 'ADMIN only' })
  async update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateCompanyBodySchema }) body: UpdateCompanyBody,
  ): Promise<{ data: CompanyDO }> {
    return { data: await this.companiesService.update({ id, body }) };
  }
}
