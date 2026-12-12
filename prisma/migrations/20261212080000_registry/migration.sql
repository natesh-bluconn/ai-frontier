-- CreateEnum
CREATE TYPE "CompanyCategory" AS ENUM ('AI_LAB', 'BIG_TECH', 'AI_INFRASTRUCTURE', 'DEVELOPER_TOOLS', 'GENERATIVE_MEDIA', 'INDIA_ECOSYSTEM', 'HYDERABAD_ECOSYSTEM', 'ACADEMIC_INSTITUTION', 'GOVERNMENT');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('RSS', 'API', 'WEBSITE', 'AGGREGATOR', 'RESEARCH', 'SOCIAL');

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "website" TEXT,
    "headquarters" TEXT,
    "country" CHAR(2),
    "category" "CompanyCategory" NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_sources" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "company_id" UUID,
    "source_url" TEXT NOT NULL,
    "feed_url" TEXT,
    "source_type" "SourceType" NOT NULL,
    "polling_interval_minutes" INTEGER NOT NULL,
    "reliability_level" SMALLINT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_checked_at" TIMESTAMP(3),
    "last_success_at" TIMESTAMP(3),
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "config" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "news_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_slug_key" ON "companies"("slug");

-- CreateIndex
CREATE INDEX "companies_name_id_idx" ON "companies"("name", "id");

-- CreateIndex
CREATE INDEX "companies_category_idx" ON "companies"("category");

-- CreateIndex
CREATE INDEX "companies_country_idx" ON "companies"("country");

-- CreateIndex
CREATE INDEX "companies_is_active_idx" ON "companies"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "news_sources_source_url_key" ON "news_sources"("source_url");

-- CreateIndex
CREATE INDEX "news_sources_source_type_idx" ON "news_sources"("source_type");

-- CreateIndex
CREATE INDEX "news_sources_company_id_idx" ON "news_sources"("company_id");

-- CreateIndex
CREATE INDEX "news_sources_is_active_idx" ON "news_sources"("is_active");

-- CreateIndex
CREATE INDEX "news_sources_consecutive_failures_idx" ON "news_sources"("consecutive_failures");

-- CreateIndex
CREATE INDEX "news_sources_last_checked_at_idx" ON "news_sources"("last_checked_at");

-- CreateIndex
CREATE INDEX "news_sources_name_id_idx" ON "news_sources"("name", "id");

-- AddForeignKey
ALTER TABLE "news_sources" ADD CONSTRAINT "news_sources_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Company names are unique case-insensitively.
CREATE UNIQUE INDEX "companies_name_lower_key" ON "companies" (lower("name"));

-- Reliability hierarchy (PRD 8.6): 1 = most reliable, 7 = least.
ALTER TABLE "news_sources" ADD CONSTRAINT "news_sources_reliability_level_check" CHECK ("reliability_level" BETWEEN 1 AND 7);

-- Polling interval bounds (minutes).
ALTER TABLE "news_sources" ADD CONSTRAINT "news_sources_polling_interval_check" CHECK ("polling_interval_minutes" BETWEEN 5 AND 1440);

ALTER TABLE "news_sources" ADD CONSTRAINT "news_sources_consecutive_failures_check" CHECK ("consecutive_failures" >= 0);
