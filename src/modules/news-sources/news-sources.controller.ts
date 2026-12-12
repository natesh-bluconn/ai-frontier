import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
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
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Roles } from '../../common/auth/roles.decorator.js';
import { ROLE, SOURCE_HEALTH, SOURCE_TYPE } from '../../common/domain/index.js';
import { toOpenApiSchema } from '../../common/http/openapi-schema.js';
import { idParamSchema } from '../../common/http/params.js';
import { createPageQuerySchema, type Page, type PageQuery } from '../../common/pagination/index.js';
import {
  createSourceBodySchema,
  listSourcesFiltersSchema,
  updateSourceBodySchema,
  type CreateSourceBody,
  type ListSourcesFilters,
  type UpdateSourceBody,
} from './news-sources.schemas.js';
import { NewsSourcesService } from './news-sources.service.js';
import type { NewsSourceView } from './news-sources.types.js';

@ApiTags('sources')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@Controller('admin/sources')
export class NewsSourcesController {
  constructor(private readonly newsSourcesService: NewsSourcesService) {}

  @Get()
  @Roles(ROLE.EDITOR, ROLE.ADMIN)
  @ApiOperation({ summary: 'List sources with their health (cursor pagination, ordered by name)' })
  @ApiQuery({ name: 'type', required: false, enum: Object.values(SOURCE_TYPE) })
  @ApiQuery({ name: 'companyId', required: false, type: String })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'health', required: false, enum: Object.values(SOURCE_HEALTH) })
  @ApiQuery({ name: 'page[size]', required: false, type: Number })
  @ApiQuery({ name: 'page[cursor]', required: false, type: String })
  @ApiOkResponse({ description: '{ data: Source[], links: { next }, totalCount }' })
  @ApiForbiddenResponse({ description: 'Wrong role' })
  async list(
    @Query({ schema: listSourcesFiltersSchema }) filters: ListSourcesFilters,
    @Query({ schema: createPageQuerySchema('string') }) page: PageQuery,
  ): Promise<Page<NewsSourceView>> {
    return await this.newsSourcesService.list({ filters, page });
  }

  @Post()
  @Roles(ROLE.ADMIN)
  @ApiOperation({ summary: 'Create a source; `config` is validated for its `sourceType`' })
  @ApiBody({ schema: toOpenApiSchema(createSourceBodySchema) })
  @ApiCreatedResponse({ description: '{ data: Source }' })
  @ApiBadRequestResponse({ description: 'Invalid body or config for the source type' })
  @ApiConflictResponse({ description: 'A source with this (normalized) URL already exists' })
  @ApiUnprocessableEntityResponse({ description: 'companyId does not exist' })
  @ApiForbiddenResponse({ description: 'ADMIN only' })
  async create(@Body({ schema: createSourceBodySchema }) body: CreateSourceBody): Promise<{ data: NewsSourceView }> {
    return { data: await this.newsSourcesService.create(body) };
  }

  @Get(':id')
  @Roles(ROLE.EDITOR, ROLE.ADMIN)
  @ApiOperation({ summary: 'Source detail including a health summary' })
  @ApiOkResponse({ description: '{ data: Source }' })
  @ApiNotFoundResponse({ description: 'Unknown source' })
  async getById(@Param('id', { schema: idParamSchema }) id: string): Promise<{ data: NewsSourceView }> {
    return { data: await this.newsSourcesService.getById(id) };
  }

  @Patch(':id')
  @Roles(ROLE.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a source. Pause or resume with { "isActive": false | true }' })
  @ApiBody({ schema: toOpenApiSchema(updateSourceBodySchema) })
  @ApiOkResponse({ description: '{ data: Source }' })
  @ApiBadRequestResponse({ description: 'Invalid body, or the resulting config is invalid for the source type' })
  @ApiNotFoundResponse({ description: 'Unknown source' })
  @ApiConflictResponse({ description: 'A source with this (normalized) URL already exists' })
  @ApiUnprocessableEntityResponse({ description: 'companyId does not exist' })
  @ApiForbiddenResponse({ description: 'ADMIN only' })
  async update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateSourceBodySchema }) body: UpdateSourceBody,
  ): Promise<{ data: NewsSourceView }> {
    return { data: await this.newsSourcesService.update({ id, body }) };
  }
}
