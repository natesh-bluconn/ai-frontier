---
description: Add or change Prisma models for the AI Frontier data model (PRD §14)
agent: feature-dev-be
---

# Prisma Model

Model change: **${input:model:Model(s) to add or change (e.g. "news_sources and companies", "add stories table")}**

## Steps

1. Read the `news-domain` skill's data-model table and the existing `prisma/models/*.prisma`.
2. Put models in `prisma/models/<area>.prisma` (e.g. `registry.prisma`, `articles.prisma`, `editorial.prisma`). Keep the generator/datasource in `schema.prisma`.
3. Conventions:
   - PascalCase model, snake_case table via `@@map("news_sources")`, camelCase fields with `@map("snake_case")`
   - `id String @id @default(uuid())`, `createdAt`/`updatedAt` (`@updatedAt`)
   - Prisma enums for statuses using the exact `news-domain` values
   - unique constraints that make collection idempotent (`original_url`, `source_url`, `slug`)
   - indexes for queue/filter queries (status + importance, `published_at`, `company_id`, `category`)
   - `onDelete` chosen deliberately: never cascade-delete published content or `editorial_history`
4. The placeholder `News` table (migration `20261118114602_news`) is superseded by these models. Drop it in a new migration and say so in your report.
5. Run `npx prisma migrate dev --name <change>`, then `npx prisma generate`, then `npx tsc -p tsconfig.json --noEmit`.
6. Never edit an applied migration. Create a new one.
