# AI Frontier — API Development Roadmap

The build order for the backend APIs: what to build first, what depends on what, and when the frontend can start using each part.

- Product spec: [.agents/PRD-AI-Frontier.md](.agents/PRD-AI-Frontier.md)
- Backend conventions: [.agents/instructions/backend.md](.agents/instructions/backend.md)

**Keep this file current.** Tick an endpoint when it is merged, and record each change in the [changelog](#changelog) at the bottom.

---

## 1. How the System Fits Together

```text
                ┌─────────────── ADMIN APP (/admin/*, login required) ───────────────┐
                │  sources & companies · editorial queue · dashboard · briefings      │
                └────────────────────────────────┬────────────────────────────────────┘
                                                 │
 news_sources ─▶ [collect] ─▶ raw_articles ─▶ [classify] ─▶ [dedupe/verify] ─▶ [write]
   (cron + BullMQ workers, no HTTP)                                                │
                                                                                   ▼
                                                   processed_articles (AWAITING_REVIEW)
                                                                                   │
                                                      editor approves + publishes  │
                                                                                   ▼
                ┌──────────────── PUBLIC SITE (/public/*, no login) ──────────────────┐
                │  feed · article page · categories · companies · Hyderabad · briefing │
                └─────────────────────────────────────────────────────────────────────┘
```

Two API surfaces:

| Surface      | Prefix      | Who                  | Auth                         |
| ------------ | ----------- | -------------------- | ---------------------------- |
| Newsroom API | `/admin/*`  | Editors, admins      | Bearer token, role `EDITOR` / `ADMIN` |
| Public API   | `/public/*` | Website readers      | None; returns published content only |

The pipeline stages (collect → classify → dedupe → write) are **background jobs, not HTTP APIs**. The admin API only triggers them and reports their status.

---

## 2. Build Order at a Glance

| Phase | Week | Builds                        | Unblocks                                    | PRD FR ids        |
| ----- | ---- | ----------------------------- | ------------------------------------------- | ----------------- |
| 0     | 1    | Foundation + auth             | Everything                                  | —                 |
| 0.5   | 1    | **Public API contract + mock data** | **Frontend can start immediately**    | —                 |
| 1     | 1    | Companies & sources registry  | Collection                                  | FR-01             |
| 2     | 2    | Collection engine             | Processing                                  | FR-02, 03, 04     |
| 3     | 3    | AI processing                 | Editorial queue                             | FR-05, 06, 07, 08 |
| 4     | 4    | Editorial workflow + dashboard | Publishing; admin app                      | FR-09, 10, 18     |
| 5     | 5    | Public API (real data)        | Public site goes live                       | FR-11, 12         |
| 6     | 6    | Daily briefing + newsletter   | Launch                                      | FR-13             |
| Later | —    | Social drafts, tools, comparisons, advanced search | —                      | FR-14 to 17       |

Rule: **a phase starts only when the phase it depends on works end to end**, i.e. data really flows through it, not just the endpoints existing.

---

## 3. Shared Conventions (frontend contract)

These apply to every endpoint. Agree on them once and keep them stable.

**List response**

```json
{
  "data": [ ... ],
  "links": { "next": "/public/articles?page[cursor]=eyJ...&page[size]=20" },
  "totalCount": 134
}
```

- Cursor pagination: `?page[size]=20&page[cursor]=<opaque>`. When `links.next` is `null`, there are no more pages.

**Single item:** `{ "data": { ... } }`

**Error**

```json
{ "statusCode": 404, "error": "Not Found", "message": "Article not-a-slug not found" }
```

| Status | Meaning                                                    |
| ------ | ---------------------------------------------------------- |
| 400    | Validation failed                                          |
| 401    | Not logged in                                              |
| 403    | Wrong role                                                 |
| 404    | Not found                                                  |
| 409    | Illegal status change (e.g. approving a rejected article)  |
| 422    | Business rule failed (e.g. publishing without a source)    |

**Other conventions**

- Dates: ISO 8601 UTC strings (`2026-12-05T09:30:00.000Z`). The frontend converts to IST for display.
- IDs: UUID strings. Public article URLs use `slug`.
- Enum values (categories, statuses, regions): exactly as listed in [.agents/skills/news-domain/SKILL.md](.agents/skills/news-domain/SKILL.md).
- API docs: Swagger UI at `/docs`, OpenAPI JSON at `/docs-json`. The frontend can generate typed clients from it.

---

## 4. Phases in Detail

### Phase 0 — Foundation (Week 1)

Infrastructure every later endpoint relies on.

- [ ] Config module (`@nestjs/config`), env validation (DB, Redis, LLM keys)
- [ ] Prisma module + base data model (PRD §14) migrated; drop the placeholder `News` table
- [ ] Global error format, Zod validation pipe, cursor pagination helper
- [ ] Swagger at `/docs`
- [ ] CORS for the frontend origins (env `CORS_ORIGINS`)
- [ ] Global auth guard + `@Public()` / `@Roles()` decorators

| Method | Endpoint             | Purpose                          | Auth   |
| ------ | -------------------- | -------------------------------- | ------ |
| GET    | `/health`            | Liveness + DB/Redis check        | Public |
| POST   | `/admin/auth/login`  | Email + password → access token  | Public |
| GET    | `/admin/auth/me`     | Current user + role              | Any user |
| POST   | `/admin/auth/logout` | Invalidate the session/token     | Any user |

**Done when:** the frontend can log in to `/admin` and gets 401/403 correctly.

### Phase 0.5 — Public API Contract + Mock Data (Week 1, in parallel)

So frontend work does not wait until week 5.

- [ ] Define the **public** response shapes (below) as Zod schemas and publish them in Swagger
- [ ] Seed script with ~30 realistic sample published articles, companies and one briefing (`npm run db:seed:demo`)
- [ ] Phase 5 endpoints implemented as **read-only queries over the seeded data**. They become "real" automatically once the pipeline fills the same tables.

**Done when:** the frontend can build the homepage, article page and category pages against a running backend.

### Phase 1 — Registry: Companies & Sources (Week 1)

| Method | Endpoint                       | Purpose                                    | Auth  |
| ------ | ------------------------------ | ------------------------------------------ | ----- |
| GET    | `/admin/companies`             | List (filter: category, country, isActive) | Editor |
| POST   | `/admin/companies`             | Create                                     | Admin |
| GET    | `/admin/companies/:id`         | Detail                                     | Editor |
| PATCH  | `/admin/companies/:id`         | Update / deactivate                        | Admin |
| GET    | `/admin/sources`               | List (filter: type, companyId, health, isActive) | Editor |
| POST   | `/admin/sources`               | Create (validates type-specific config)    | Admin |
| GET    | `/admin/sources/:id`           | Detail + health summary                    | Editor |
| PATCH  | `/admin/sources/:id`           | Update / pause / resume                    | Admin |

- [ ] Seed the initial ~40 sources (PRD §21) as data

**Done when:** all 40 sources are in the DB and an admin can add one without a code change.

### Phase 2 — Collection Engine (Week 2)

Mostly background work: cron → `collect` queue → RSS / API / website collectors → `raw_articles`.

- [ ] RSS collector · [ ] API collectors (NewsAPI, arXiv, GitHub, Hugging Face) · [ ] website monitor
- [ ] robots.txt + per-host rate limit, retries with backoff, `collection_runs` logging
- [ ] URL normalization + `content_hash` exact dedupe

| Method | Endpoint                              | Purpose                                 | Auth  |
| ------ | ------------------------------------- | --------------------------------------- | ----- |
| POST   | `/admin/sources/:id/collect`          | Collect now (enqueue, returns job id)   | Admin |
| GET    | `/admin/sources/:id/runs`             | Collection history for a source         | Editor |
| GET    | `/admin/collection/runs`              | Recent runs across sources (filter: status) | Editor |
| GET    | `/admin/raw-articles`                 | Collected items (filter: source, status, date) | Editor |
| GET    | `/admin/raw-articles/:id`             | Detail                                  | Editor |

**Done when:** 50–150 items a day are collected automatically, failures retry, and one broken source doesn't stop the others.

### Phase 3 — AI Processing (Week 3)

Background: `classify` → `dedupe` → `write` queues through the provider-agnostic LLM client.

- [ ] Relevance pre-filter (before any LLM call)
- [ ] Classification + importance score (weights in code)
- [ ] Story clustering / near-duplicate detection
- [ ] Editorial draft with cited claims; citation check
- [ ] Source references stored in `article_sources`

| Method | Endpoint                               | Purpose                                     | Auth   |
| ------ | -------------------------------------- | ------------------------------------------- | ------ |
| GET    | `/admin/articles`                      | Processed articles (filter: processingStatus, category, company, region, minImportance) | Editor |
| GET    | `/admin/articles/:id`                  | Full detail: draft, sources, score breakdown, model + prompt version | Editor |
| POST   | `/admin/articles/:id/reprocess`        | Re-run processing (optionally from a stage) | Editor |
| GET    | `/admin/stories/:id`                   | One story with all its grouped articles     | Editor |

**Done when:** every collected AI item becomes a draft with a summary, an explanation, a score and source links, and duplicates are grouped into one story.

### Phase 4 — Editorial Workflow + Dashboard (Week 4)

The core of the newsroom. **The only path to publication.**

| Method | Endpoint                                 | Purpose                                          | Auth   |
| ------ | ---------------------------------------- | ------------------------------------------------ | ------ |
| GET    | `/admin/editorial/queue`                 | `AWAITING_REVIEW` items, sorted by importance, then date | Editor |
| PATCH  | `/admin/articles/:id`                    | Edit headline/summary/body/category/SEO          | Editor |
| POST   | `/admin/articles/:id/approve`            | Approve                                          | Editor |
| POST   | `/admin/articles/:id/reject`             | Reject (reason required)                         | Editor |
| POST   | `/admin/articles/:id/publish`            | Publish an approved article (creates slug)       | Editor |
| POST   | `/admin/articles/:id/unpublish`          | Take down                                        | Admin  |
| POST   | `/admin/stories/merge`                   | Merge duplicate stories                          | Editor |
| GET    | `/admin/articles/:id/history`            | Editorial history                                | Editor |
| GET    | `/admin/dashboard/stats`                 | PRD §15 numbers: sources, collected today, duplicates filtered, awaiting processing/review, published, failed jobs | Editor |

**Done when:** an editor can go from queue → edit → approve → publish, every action is in the history, and nothing reaches `PUBLISHED` any other way.

### Phase 5 — Public API (Week 5)

These endpoints exist since Phase 0.5 over seed data. This phase makes them production quality: real data, caching, SEO fields and filters.

| Method | Endpoint                               | Purpose                                                | PRD |
| ------ | -------------------------------------- | ------------------------------------------------------ | --- |
| GET    | `/public/articles`                     | Feed (filter: category, company, region, from/to date, minImportance) | 10.1, 10.8 |
| GET    | `/public/articles/:slug`               | Article page incl. "What does this mean?", sources, SEO | 10.3 |
| GET    | `/public/articles/top`                 | Top stories today (homepage hero)                      | 17 |
| GET    | `/public/categories`                   | Category list with counts                              | 6 |
| GET    | `/public/categories/:slug/articles`    | Category page                                          | 6 |
| GET    | `/public/companies`                    | Company directory                                      | 10.2 |
| GET    | `/public/companies/:slug`              | Company profile + latest articles                      | 10.2 |
| GET    | `/public/hyderabad`                    | Hyderabad section (articles where region = HYDERABAD)  | 10.6 |
| GET    | `/public/search?q=`                    | Basic Postgres full-text search                        | 10.8 |
| GET    | `/public/sitemap.xml`, `/public/rss.xml` | SEO + syndication                                    | — |

**Done when:** the public site runs entirely on real published articles.

### Phase 6 — Daily Briefing + Newsletter (Week 6)

| Method | Endpoint                                   | Purpose                                     | Auth   |
| ------ | ------------------------------------------ | ------------------------------------------- | ------ |
| POST   | `/admin/briefings/generate`                | Generate today's draft (also runs on cron)  | Editor |
| GET    | `/admin/briefings` · `/admin/briefings/:id` | List / detail                              | Editor |
| PATCH  | `/admin/briefings/:id`                     | Edit                                        | Editor |
| POST   | `/admin/briefings/:id/publish`             | Publish + queue the newsletter send         | Editor |
| GET    | `/public/briefings/latest` · `/public/briefings/:date` | Read on the site                | Public |
| POST   | `/public/newsletter/subscribe`             | Subscribe (double opt-in email)             | Public |
| GET    | `/public/newsletter/confirm?token=`        | Confirm subscription                        | Public |
| POST   | `/public/newsletter/unsubscribe`           | Unsubscribe                                 | Public |

**Done when:** each morning a briefing draft is waiting, an editor publishes it, and subscribers receive it.

### Later (P1 / P2, after launch)

| Feature                         | FR    | Endpoints (sketch)                              |
| ------------------------------- | ----- | ----------------------------------------------- |
| Social post drafts              | FR-14 | `/admin/articles/:id/social-drafts`             |
| Analytics dashboard (audience)  | FR-18 | `/admin/analytics/*`                            |
| AI tool directory               | FR-15 | `/public/tools`, `/admin/tools`                 |
| Model comparison                | FR-16 | `/public/comparisons/:slug`                     |
| Advanced search                 | FR-17 | `/public/search` (facets, ranking)              |
| Weekly edition                  | —     | `/admin/briefings` with `type=WEEKLY`           |
| User/editor management          | —     | `/admin/users`                                  |

---

## 5. Public Response Shapes (frontend reference)

```ts
// GET /public/articles → list of ArticleCard; GET /public/articles/:slug → ArticleDetail
interface ArticleCard {
  slug: string;
  headline: string;
  summary: string;
  category: string;              // e.g. 'AI_MODELS'
  region: 'HYDERABAD' | 'INDIA' | 'GLOBAL';
  company: { slug: string; name: string } | null;
  importanceScore: number;       // 1–10
  verificationStatus: 'OFFICIAL' | 'REPORTED' | 'UNVERIFIED' | 'RUMOUR' | 'CONFLICTING';
  publishedAt: string;           // ISO UTC
  originalPublishedAt: string | null;
}

interface ArticleDetail extends ArticleCard {
  body: string;                  // markdown
  explanation: string;           // "What does this mean?"
  developerImplications: string | null;
  businessImplications: string | null;
  sources: { title: string; url: string; type: string; relevance: 'PRIMARY' | 'SUPPORTING' }[];
  seo: { title: string; description: string };
  relatedArticles: ArticleCard[];
}

interface CompanyProfile {
  slug: string;
  name: string;
  website: string;
  country: string;
  category: string;
  description: string;
  latestArticles: ArticleCard[];
}
```

Changing these shapes after the frontend starts using them needs a changelog entry, and the frontend must be told.

---

## 6. Open Decisions

| # | Decision                                   | Default until decided                    |
| - | ------------------------------------------ | ---------------------------------------- |
| 1 | Admin auth: own email/password + JWT, or an external provider (Clerk/Auth0/Cognito)? | Own JWT, httpOnly cookie for the admin app |
| 2 | Frontend hosting domain(s), needed for CORS and cookies | `http://localhost:3000` in dev           |
| 3 | Email provider for the newsletter          | Decide by week 5                         |
| 4 | Default LLM provider/models per task       | Configurable via env; pick cheapest that passes fixtures |
| 5 | Redis hosting for BullMQ                   | Local Docker in dev                      |

---

## Changelog

| Date       | Change                     |
| ---------- | -------------------------- |
| 2026-12-05 | Initial roadmap            |
