---
name: test-writing-be
description: >
  Test writing for the AI Frontier NestJS 12 (ESM) + Prisma codebase using Vitest and
  Supertest. Use when writing, reviewing, or improving unit tests (services, processors,
  collectors, LLM-agent code) or E2E tests (admin/public HTTP APIs, editorial workflow),
  including fixtures for RSS feeds, HTML pages and LLM responses.
---

# Backend Test Writing — Vitest + NestJS

## Philosophy

- Test **behaviour**, not implementation; tests must survive refactors.
- **AAA** (Arrange, Act, Assert), with names `inputX`, `mockX`, `actualX`, `expectedX`.
- Mock **only at boundaries**: `LLM_CLIENT`, the HTTP fetcher, BullMQ queues, the clock. Never mock the code under test.
- **Deterministic:** no real network, no real LLM, no real time (`vi.useFakeTimers()` / injected clock).

## Where Tests Go

| Kind  | Location                                 | Config                  | Command            |
| ----- | ---------------------------------------- | ----------------------- | ------------------ |
| Unit  | `src/**/x.service.spec.ts` (next to source) | `vitest.config.ts`      | `npm run test`     |
| E2E   | `test/<module>/<module>.e2e-spec.ts`     | `vitest.config.e2e.ts`  | `npm run test:e2e` |
| Fixtures | `test/fixtures/{rss,html,llm/<agent>}/…` | —                       | —                  |

Globals are on (`describe`, `it`, `expect`, `vi`). ESM: relative imports end in `.js`.

## Unit Test Template

```typescript
import { Test } from '@nestjs/testing';
import { ClassificationService } from './classification.service.js';
import { LLM_CLIENT, type LlmClient } from '../../common/llm/llm.types.js';
import { ProcessedArticlesRepository } from '../processed-articles/processed-articles.repository.js';
import validClassification from '../../../test/fixtures/llm/classify/valid.json' with { type: 'json' };

describe('ClassificationService', () => {
  let service: ClassificationService;
  const mockLlm = { generateStructured: vi.fn() } satisfies LlmClient;
  const mockRepository = { findRawById: vi.fn(), saveClassification: vi.fn(), markFailed: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ClassificationService,
        { provide: LLM_CLIENT, useValue: mockLlm },
        { provide: ProcessedArticlesRepository, useValue: mockRepository },
      ],
    }).compile();
    service = moduleRef.get(ClassificationService);
  });

  it('stores weighted importance computed in code, not by the model', async () => {
    // Arrange
    mockRepository.findRawById.mockResolvedValue(inputRawArticle);
    mockLlm.generateStructured.mockResolvedValue({ output: validClassification, model: 'test-model', usage: ZERO_USAGE });

    // Act
    await service.classify({ rawArticleId: inputRawArticle.id });

    // Assert
    expect(mockRepository.saveClassification).toHaveBeenCalledWith(
      expect.objectContaining({ importanceScore: 8.1, llmModel: 'test-model' }),
    );
  });
});
```

## What Every Pipeline Area Must Cover

| Area              | Required cases                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Collectors        | parses fixture feed/HTML; normalizes URLs; skips duplicates; one bad item doesn't fail the batch; robots-disallowed path is skipped; HTTP 5xx → throws (so BullMQ retries) |
| Dedupe            | same normalized URL; same content hash; different articles that share a title prefix stay separate |
| LLM agents        | valid output; schema-invalid → one retry → `FAILED`; citation to an unknown source → rejected; injection fixture → `suspectedInjection` flagged, not auto-advanced |
| Importance score  | weights from PRD §16; source reliability derived from level, not the LLM; rounding                 |
| Editorial         | each allowed status transition; each disallowed one → 409; publish without a source → 422; history row written |
| Scheduler         | only due sources enqueued; deterministic `jobId`; inactive sources skipped                          |

## E2E Template

```typescript
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { LLM_CLIENT } from '../../src/common/llm/llm.types.js';

describe('Editorial (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(LLM_CLIENT)
      .useValue({ generateStructured: vi.fn() })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  it('rejects publish from a non-editor with 403', async () => {
    const actual = await request(app.getHttpServer())
      .post(`/admin/articles/${articleId}/approve`)
      .set('Authorization', `Bearer ${readerToken}`);

    expect(actual.status).toBe(403);
  });

  it('public feed never returns unpublished articles', async () => {
    const actual = await request(app.getHttpServer()).get('/public/articles');

    expect(actual.body.data.every((a: { editorialStatus: string }) => a.editorialStatus === 'PUBLISHED')).toBe(true);
  });
});
```

- E2E uses a dedicated Postgres test database (`DATABASE_URL` from `.env.test`). Truncate tables between files and seed only what each test needs.
- Queues in E2E: override them with an in-memory fake, or run workers inline. Never depend on timing.

## Checklist

- [ ] AAA structure, descriptive `it('…')` describing behaviour
- [ ] `vi.clearAllMocks()` in `beforeEach`
- [ ] No real LLM, HTTP or clock
- [ ] Happy path + validation error + not found + auth (403) + edge cases
- [ ] Editorial-integrity paths tested whenever the code touches publishing
