---
name: coding-standards-be
description: >
  Backend coding standards for the AI Frontier NestJS 12 (ESM) + TypeScript + Prisma 7
  codebase. Use when writing, reviewing, or evaluating backend code: architecture layers,
  TypeScript rules, Zod validation, auth roles, cursor pagination, Prisma, BullMQ workers,
  and the editorial-integrity rules every change must respect.
---

# Backend Coding Standards — AI Frontier

## Core Principles

- Write correct, secure, readable, efficient code. If you do not know, say so; do not guess.
- Prefer modularization over duplication; prefer immutability (`const`, spread, no mutation).
- **Editorial integrity beats convenience:** no auto-publish, untrusted article content, traceable sources. See `.agents/instructions/backend.md`.

## ESM

```typescript
// ✅ relative imports end in .js
import { SourcesRepository } from './sources.repository.js';
// ❌
import { SourcesRepository } from './sources.repository';
```

Use `import.meta.dirname` instead of `__dirname`.

## TypeScript

- Strict mode; no `any`; no type assertions (`as`, `!`); narrow with Zod or type guards.
- No TS enums: `const` maps. Prisma enums are fine.
- `interface` for object shapes, `type` for unions and derived types.
- Explicit return types on exported functions and public methods.
- Multiple params → one object; multiple results → one object.
- `function` keyword for standalone functions.
- No `console.log`: `private readonly logger = new Logger(ClassName.name)`.

```typescript
export const ANNOUNCEMENT_TYPE = {
  MODEL_RELEASE: 'MODEL_RELEASE',
  PRODUCT_LAUNCH: 'PRODUCT_LAUNCH',
  RESEARCH: 'RESEARCH',
} as const;
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPE)[keyof typeof ANNOUNCEMENT_TYPE];
```

## Naming

| Thing               | Convention            | Example                                  |
| ------------------- | --------------------- | ---------------------------------------- |
| Files & directories | kebab-case            | `news-sources/news-sources.service.ts`   |
| Classes             | PascalCase            | `NewsSourcesService`                     |
| Functions/variables | camelCase             | `findDueSources`                         |
| Booleans            | auxiliary verb        | `isActive`, `hasOriginalSource`          |
| Constants           | UPPER_SNAKE_CASE      | `MAX_COLLECTION_ATTEMPTS`                |
| Zod schemas         | `xSchema` + `X` type  | `createSourceBodySchema`, `CreateSourceBody` |
| Queues              | `QUEUE.X` constant    | `QUEUE.CLASSIFY = 'classify'`            |

## Error Handling

Guard clauses first, happy path last, no `else` after `return`.

```typescript
async approveArticle(params: { articleId: string; editorId: string }): Promise<PublishedArticle> {
  const article = await this.processedArticlesRepository.findById(params.articleId);
  if (!article) {
    throw new NotFoundException(`Article ${params.articleId} not found`);
  }
  if (article.sources.length === 0) {
    throw new UnprocessableEntityException('Cannot publish an article without an original source');
  }
  if (article.editorialStatus !== EDITORIAL_STATUS.AWAITING_REVIEW) {
    throw new ConflictException(`Article is ${article.editorialStatus}, not awaiting review`);
  }

  return await this.publishedArticlesRepository.publish({ article, approvedBy: params.editorId });
}
```

## Layers

| Layer          | Responsibility                                  | Must NOT              |
| -------------- | ----------------------------------------------- | --------------------- |
| Controller     | HTTP, auth decorators, validation, Swagger      | Business logic        |
| Service        | Business logic, orchestration, enqueue jobs     | Touch Prisma          |
| Repository     | Prisma queries, DAO→DO mapping (`toDO()`)       | Business logic        |
| Processor      | BullMQ `WorkerHost`: unpack job → call service  | Business logic        |
| `common/*`     | LLM, HTTP fetch, email wrappers                 | Business logic        |

## Validation — Zod via Standard Schema

```typescript
// news-sources.schemas.ts
export const createSourceBodySchema = z.object({
  name: z.string().min(1),
  companyId: z.string().uuid().nullable(),
  sourceType: z.enum(['RSS', 'API', 'WEBSITE']),
  sourceUrl: z.string().url(),
  feedUrl: z.string().url().nullable(),
  pollingIntervalMinutes: z.number().int().min(5).max(1440),
  reliabilityLevel: z.number().int().min(1).max(7),
});
export type CreateSourceBody = z.infer<typeof createSourceBodySchema>;

// news-sources.controller.ts
@Post()
@Roles(ROLE.ADMIN)
async create(@Body({ schema: createSourceBodySchema }) body: CreateSourceBody): Promise<NewsSource> {
  return await this.newsSourcesService.create(body);
}
```

## Routes & Auth

- `/admin/...`: newsroom API, `@Roles(ROLE.EDITOR, ROLE.ADMIN)` (global guard, no `@UseGuards`)
- `/public/...`: reader API, `@Public()`, returns `PUBLISHED` content only
- Plural resources, `GET`/`POST`/`PATCH`/`DELETE`; actions as sub-resources: `POST /admin/articles/:id/approve`

## Pagination

Cursor-based for every list endpoint, via `src/common/pagination/`. Response: `{ data, links: { next }, totalCount }`. Fetch `size + 1` rows to know whether a next page exists.

## Prisma

- Import `PrismaModule`; repositories inject `PrismaService`.
- No queries in loops: `findMany({ where: { id: { in: ids } } })`, `createMany`.
- Idempotent writes: unique `original_url` / `content_hash` + `createMany({ skipDuplicates: true })`.
- Repository returns `null` when not found; the service decides what that means.
- Wrap multi-table editorial actions (publish + history row) in `prisma.$transaction`.

## Background Jobs (BullMQ + @nestjs/schedule)

```typescript
// collection.scheduler.ts — cron only enqueues, never does the work
@Cron(CronExpression.EVERY_5_MINUTES)
async enqueueDueSources(): Promise<void> {
  const now = new Date();
  const dueSources = await this.newsSourcesService.findDue({ now });
  const slot = Math.floor(now.getTime() / COLLECTION_SLOT_MS); // same slot → same jobId → no double enqueue
  await this.collectQueue.addBulk(
    dueSources.map((source) => ({
      name: JOB.COLLECT_SOURCE,
      data: { sourceId: source.id },
      opts: { jobId: `collect:${source.id}:${slot}`, attempts: 3, backoff: { type: 'exponential', delay: 30_000 } },
    })),
  );
}

// collection.processor.ts
@Processor(QUEUE.COLLECT, { concurrency: 5 })
export class CollectionProcessor extends WorkerHost {
  async process(job: Job<CollectSourceJob>): Promise<void> {
    await this.collectionService.collectSource({ sourceId: job.data.sourceId });
  }
}
```

- Job payloads carry **ids only**.
- Deterministic `jobId` gives idempotent enqueueing.
- Guard cron handlers with `@nestjs/locks` so only one instance enqueues.
- Retries and backoff go in job opts. Mark the row `FAILED` after the final attempt.

## Hard Rules

- No queries in loops. No business logic in repositories, processors or `common/*`.
- NestJS exceptions in services; never `throw new Error()` across the HTTP boundary.
- No secrets in code; API keys come from `ConfigService` only.
- No LLM call without schema-validated output (see `llm-agent-prompts`).
- No path that sets `PUBLISHED` except the editor approve/publish endpoint.

## Commands

```bash
npm run lint                         # oxlint --type-aware
npx tsc -p tsconfig.json --noEmit    # type check
npm run test                         # unit (vitest)
npm run test:e2e                     # e2e
```
