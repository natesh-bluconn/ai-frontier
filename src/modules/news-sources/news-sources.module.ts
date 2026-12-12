import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma/prisma.module.js';
import { CompaniesModule } from '../companies/companies.module.js';
import { NewsSourcesController } from './news-sources.controller.js';
import { NewsSourcesRepository } from './news-sources.repository.js';
import { NewsSourcesService } from './news-sources.service.js';

@Module({
  imports: [PrismaModule, CompaniesModule],
  controllers: [NewsSourcesController],
  providers: [NewsSourcesService, NewsSourcesRepository],
  exports: [NewsSourcesService],
})
export class NewsSourcesModule {}
