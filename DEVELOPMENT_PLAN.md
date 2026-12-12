# AI Frontier — Backend Development Plan

The task-level plan for building the AI Frontier backend MVP in 6 weeks: what to build in each phase, in which order, with which packages, tables, tests and checks.

| Document | Answers |
| --- | --- |
| [.agents/PRD-AI-Frontier.md](.agents/PRD-AI-Frontier.md) | **What** the product is and why |
| [API_ROADMAP.md](API_ROADMAP.md) | **Which endpoints**, their contracts and build order |
| **This file** | **How** we build it: tasks, modules, schema, tests, milestones |
| [.agents/instructions/backend.md](.agents/instructions/backend.md) | Coding conventions every task follows |

**Keep this file current.** Tick a task when it is merged. When scope or order changes, update the plan and add a line to the [changelog](#changelog).

---

## 1. Goal

**MVP milestone (PRD §25):** an automated backend that monitors 40 sources, collects new announcements, removes duplicates, classifies and scores stories, and fills a daily editorial review queue. An editor approves each article before it appears on the public site, and a daily briefing goes out.

**Launch targets (PRD §21):**

| Metric | Target |
| --- | --- |
| Monitored sources | 40 |
| Collected records / day | 50–150 |
| Approved stories / day | 5–15 |
| Published articles with an original source | 100% |
| Duplicate publications | 0 |
| Articles published without editor approval | 0 (enforced in code) |

**Out of scope for the MVP:** autonomous publishing, paid subscriptions, model benchmarking, social auto-posting, mobile app, recommendation engine.

---

## 2. Starting Point (as of 2026-12-12)

| Area | State |
| --- | --- |
| App | Fresh NestJS 12 ESM scaffold (`AppController`/`AppService` only) |
| Database | Prisma 7 set up; only a placeholder `News` table exists (migration `20261118114602_news`) |
| Dependencies | Core Nest, Prisma, pg, Vitest, oxlint. **Not yet installed:** config, swagger, schedule, bullmq, locks, resilience, auth, terminus, zod |
| Tests | Scaffold spec + one e2e spec |
| Agent tooling | Agents, skills and instructions in `.agents/` and `.claude/` |

**Stack decision:** PRD §13 suggests FastAPI, Python workers and Temporal. We build on **NestJS + Prisma + BullMQ** instead, as defined in `backend.md`. The PRD's architecture *goals* (independent workers, separate queues, retries, Postgres full-text search) still apply.

---

## 3. Architecture Summary

```text
@nestjs/schedule cron ─▶ collect queue ─▶ raw_articles
                                             │  (id only in job payload)
                                             ▼
                  classify queue ─▶ dedupe queue ─▶ write queue ─▶ processed_articles
                                                                        │ AWAITING_REVIEW
                                                                        ▼
                                      /admin editorial actions (human only) ─▶ published_articles
                                                                        │
                                              /public reader API ◀──────┤
                                              briefing queue (cron) ◀───┘
```

- One BullMQ queue and worker per stage. Each stage reads from the DB, writes to the DB and enqueues the next stage **by id**.
- `@nestjs/locks` makes sure each cron runs on only one instance.
- `common/llm` is a provider-agnostic `LlmClient`; `common/fetch` wraps outbound HTTP with robots.txt, per-host rate limits and `@nestjs/resilience` retries.
- Two HTTP surfaces: `/admin/*` (auth, `EDITOR`/`ADMIN`) and `/public/*` (unauthenticated, `PUBLISHED` only).

### Target module layout

```text
src/
├── common/
│   ├── config/        env schema (Zod) + typed config
│   ├── domain/        const maps: categories, statuses, regions, weights (news-domain skill)
│   ├── pagination/    cursor helper → { data, links: { next }, totalCount }
│   ├── errors/        global exception filter (API_ROADMAP §3 error shape)
│   ├── auth/          global guard, @Public(), @Roles(), current-user decorator
│   ├── llm/           LlmClient port + provider adapters
│   ├── fetch/         HTTP fetcher, robots.txt, rate limiting
│   └── prisma/        PrismaModule
└── modules/
    ├── health/  auth/  users/
    ├── companies/  news-sources/
    ├── collection/          scheduler, RSS/API/website collectors, collection_runs
    ├── processing/          classify, dedupe/verify, write workers
    ├── editorial/           queue, transitions, history, dashboard stats
    ├── published-articles/
    ├── public/              reader API
    ├── briefings/  newsletter/
    └── distribution/        (post-MVP social drafts)
```

---

## 4. Data Model Rollout

Tables follow the `news-domain` skill (PRD §14 plus additions). Each migration lands in the phase that first needs it, so we don't design everything upfront.

| Migration | Phase | Tables / changes |
| --- | --- | --- |
| `drop_news_placeholder` | 0 | Drop `News` |
| `auth_users` | 0 | `users` (email, password_hash, role `EDITOR`/`ADMIN`, is_active), sessions/token revocation if needed |
| `registry` | 1 | `companies`, `news_sources` (+ `config` JSONB, health columns) |
| `collection` | 2 | `raw_articles`, `collection_runs` |
| `processing` | 3 | `stories`, `processed_articles`, `article_sources` |
| `editorial` | 4 | `published_articles`, `editorial_history` |
| `public_search` | 5 | `tsvector` column + GIN index on published articles |
| `briefings` | 6 | `briefings`, `newsletter_subscribers` |

**Phase 0.5 exception:** the public API needs `published_articles`, `companies` and related tables for the mock-data seed in week 1. Create the read-side tables early (registry + a minimal `processed_articles`/`published_articles`/`article_sources`) so the seed and the real pipeline fill **the same tables**. Later phases add columns; they don't replace tables.

Rules: `npx prisma migrate dev --name <change>`; never edit an applied migration; UUID ids; `created_at`/`updated_at` everywhere; `@@map` to snake_case.

---

## 5. Phase Plan

Each phase lists its tasks, the agent or skill to use (from the routing table in `.claude/CLAUDE.md`), and an exit check. **A phase starts only after the phase it depends on works end to end.** Endpoint tables live in `API_ROADMAP.md` §4.

### Phase 0 — Foundation (Week 1)

Agent: `feature-dev-be` · Skills: `coding-standards-be`, `news-domain`

- [ ] Install: `@nestjs/config`, `@nestjs/swagger`, `@nestjs/terminus`, `@nestjs/authentication`, `@nestjs/authorization` (or JWT, see decision #1), `zod`
- [ ] `common/config`: Zod-validated env (`DATABASE_URL`, `REDIS_URL`, `CORS_ORIGINS`, `JWT_SECRET`, LLM keys); fail fast on startup; update `.env.example`
- [ ] `common/prisma`: `PrismaModule` with `@prisma/adapter-pg`; migration `drop_news_placeholder`
- [ ] `common/domain`: all const maps from the `news-domain` skill (single source of truth)
- [ ] Global `StandardSchemaValidationPipe`, global exception filter with the API_ROADMAP error shape
- [ ] `common/pagination`: cursor encode/decode + response builder, with unit tests
- [ ] Swagger at `/docs` and `/docs-json`; CORS from `CORS_ORIGINS`
- [ ] Auth: `users` table, password hashing, login/me/logout, global guard (`APP_GUARD`), `@Public()`, `@Roles()`; admin user seed script
- [ ] `GET /health` with a DB check (Redis check added in Phase 2)
- [ ] E2E tests run against a separate `ai_frontier_test` database, never the dev DB
- [ ] Remove scaffold `AppController`/`AppService` and their tests
- [ ] CI: lint, `tsc --noEmit`, unit tests, e2e against a Postgres service

**Exit:** login works; `/admin/*` returns 401 without a token and 403 with the wrong role; CI is green.

### Phase 0.5 — Public Contract + Mock Data (Week 1, in parallel)

Agent: `feature-dev-be` · Skills: `coding-standards-be`, `news-domain`

- [ ] Zod schemas for `ArticleCard`, `ArticleDetail`, `CompanyProfile` (API_ROADMAP §5), exposed in Swagger
- [ ] Read-side tables (see §4 exception)
- [ ] `npm run db:seed:demo`: ~30 published articles across categories and regions (including Hyderabad), companies, sources, one briefing
- [ ] `public` module: feed, article by slug, categories, companies, Hyderabad, as read-only queries returning `PUBLISHED` only
- [ ] E2E tests: unpublished content never appears in `/public/*`

**Exit:** the frontend builds homepage, article page and category pages against a running backend.

### Phase 1 — Companies & Sources Registry (Week 1) · FR-01

Agent: `feature-dev-be` · Skills: `source-registry`, `news-domain`

- [ ] `companies` module: CRUD per API_ROADMAP, slug generation, filters, cursor pagination
- [ ] `news-sources` module: CRUD; per-`source_type` Zod config validation (RSS / API / WEBSITE / AGGREGATOR / RESEARCH / SOCIAL); pause/resume
- [ ] Seed data (idempotent upsert): PRD §7 companies and the initial ~40 sources with reliability levels
- [ ] Unit tests for config validation; e2e tests for role checks (EDITOR read, ADMIN write)

**Exit:** all 40 sources are in the DB; an admin adds a source through the API without a code change.

### Phase 2 — Collection Engine (Week 2) · FR-02, 03, 04

Agent: `pipeline-dev` · Skills: `news-domain`, `source-registry`, `llm-agent-prompts` (not needed yet, but load for the shape of later stages)

- [ ] Install: `@nestjs/schedule`, `@nestjs/bullmq`, `bullmq`, `@nestjs/locks`, `@nestjs/resilience`, an RSS parser, an HTML extractor
- [ ] `common/fetch`: user agent, timeouts, robots.txt cache, per-host rate limit, retry with backoff
- [ ] SSRF guard in `common/fetch`: resolve the host and block loopback, link-local and private ranges at fetch time, including after redirects (the Phase 1 schema checks can't cover DNS)
- [ ] A source disallowed by robots.txt is skipped and flagged (e.g. `BLOCKED_BY_ROBOTS`) instead of retried; activating a WEBSITE/AGGREGATOR source through the API doesn't bypass this
- [ ] Scheduler cron (locked): finds sources due by `polling_interval_minutes`, enqueues one `collect` job per source id
- [ ] Collectors behind one interface: RSS, API (NewsAPI, arXiv, GitHub, Hugging Face), website monitor (diff a listing page)
- [ ] Normalization: URL canonicalization + `content_hash` (rules in `news-domain`); `createMany({ skipDuplicates: true })`
- [ ] Store summaries/excerpts and a `raw_content_reference`, not full copyrighted bodies
- [ ] `collection_runs` per job; source health (`last_success_at`, `consecutive_failures`); mark `FAILED` on the final attempt
- [ ] One failing source never blocks the others (per-source jobs, isolated errors)
- [ ] Admin endpoints: collect-now, runs, raw articles
- [ ] Fixtures: recorded RSS XML, API JSON, HTML pages. No live network in tests.

**Exit:** run for 48 h locally/staging; 50–150 items/day; a deliberately broken source retries, is logged and doesn't affect the rest; no duplicate rows.

### Phase 3 — AI Processing (Week 3) · FR-05, 06, 07, 08

Agent: `pipeline-dev` · Skills: `news-domain`, `llm-agent-prompts`

- [ ] `common/llm`: `LlmClient` port, at least one provider adapter, model per task from config, token/cost logging
- [ ] Relevance pre-filter (keywords/rules, no LLM) → `FILTERED_OUT`, to keep LLM cost down
- [ ] **Classify** worker: company, region, category, announcement type, entities, per-criterion scores; importance computed **in code** from `IMPORTANCE_WEIGHTS`
- [ ] **Dedupe/verify** worker: exact hash → near-duplicate (title/embedding similarity) → `stories` clustering; verification status from source reliability (level 6–7 alone is never `OFFICIAL`)
- [ ] **Write** worker: headline, summary, "What does this mean?", developer/business implications, SEO; every claim cites a supplied source, otherwise the output is rejected
- [ ] `article_sources` with ≥1 `PRIMARY` per article; `llm_model` + `prompt_version` on every LLM row
- [ ] Prompt-injection defence: article text in delimiters, never in instructions; Zod-validated output; missing data stays `null`
- [ ] Admin endpoints: articles list/detail, reprocess (from a stage), story detail
- [ ] Tests with recorded LLM JSON fixtures, including malformed output, missing citations and an injection attempt inside article text

**Exit:** every relevant collected item becomes an `AWAITING_REVIEW` draft with summary, explanation, score and sources; duplicates are grouped into one story.

### Phase 4 — Editorial Workflow + Dashboard (Week 4) · FR-09, 10, 18

Agent: `feature-dev-be` · Skills: `coding-standards-be`, `news-domain`

- [ ] Status transition map (`news-domain` skill); illegal transition → 409
- [ ] Queue: `AWAITING_REVIEW`, sorted by importance then date; score ≥ 8 flagged "surface immediately"
- [ ] Edit, approve, reject (reason required), publish (creates unique slug; 422 if no source), unpublish (ADMIN), merge stories, reprocess
- [ ] `editorial_history`: append-only row for every action with actor, from/to status, diff
- [ ] **Integrity guard:** only the publish endpoint (authenticated editor) can set `PUBLISHED`; add a test that every other code path (workers, crons, seeds outside demo) cannot
- [ ] `GET /admin/dashboard/stats` (PRD §15 counts)

**Exit:** queue → edit → approve → publish works end to end; every action is in the history; nothing reaches `PUBLISHED` any other way.

### Phase 5 — Public API on Real Data (Week 5) · FR-11, 12

Agent: `feature-dev-be` · Skills: `coding-standards-be`, `news-domain`

- [ ] Switch the Phase 0.5 endpoints to real published data (same tables, so mostly verification)
- [ ] Filters: category, company, region (`HYDERABAD` counts as `INDIA`), date range, min importance
- [ ] Top stories, related articles, company profile with latest articles, Hyderabad section
- [ ] Postgres full-text search (`tsvector` + GIN), `/public/search`
- [ ] `sitemap.xml`, `rss.xml`; HTTP caching headers (`@nestjs/cache-manager` if needed)
- [ ] Contract tests: responses match the published Zod schemas; any shape change gets a changelog entry in `API_ROADMAP.md`

**Exit:** the public site runs entirely on editor-published articles.

### Phase 6 — Daily Briefing, Newsletter, Launch (Week 6) · FR-13

Agent: `pipeline-dev` (generation) + `feature-dev-be` (endpoints) · Skills: `news-domain`, `llm-agent-prompts`

- [ ] Briefing cron (locked, early morning IST): draft from the previous day's **published** articles only (top 5, biggest story explained, models, tool of the day, Hyderabad, India, developer, research)
- [ ] Briefing admin endpoints (edit, publish); public briefing endpoints
- [ ] Newsletter: double opt-in subscribe, confirm, unsubscribe; send queued on briefing publish (`@nestjs/mail` + provider, decision #3)
- [ ] Launch hardening:
  - [ ] Observability: `npx @nestjs/observe link` (or chosen tool), structured logs with job id + source id
  - [ ] Rate limiting on public endpoints (`@nestjs/throttler`)
  - [ ] Production Docker image, migrations on deploy, Redis + Postgres provisioned
  - [ ] Backup and restore check for Postgres
  - [ ] Security review (`/security-review`) and a content-quality review of the first week's drafts

**Exit:** each morning a briefing draft is waiting; an editor publishes it; subscribers receive it; the site is live.

### Later (post-launch, P1/P2)

Social drafts (FR-14, never auto-posted), audience analytics (FR-18), AI tool directory (FR-15), model comparisons (FR-16), advanced search (FR-17), weekly edition, editor management. Sketches are in `API_ROADMAP.md`.

---

## 6. Timeline

| Week | Main track | Parallel track | Milestone |
| --- | --- | --- | --- |
| 1 | Phase 0 foundation + Phase 1 registry | Phase 0.5 public contract + seed | Frontend unblocked; 40 sources registered |
| 2 | Phase 2 collection | Frontend admin login + registry screens | Automated collection running |
| 3 | Phase 3 AI processing | Prompt fixtures + cost tuning | Drafts in the review queue |
| 4 | Phase 4 editorial workflow | Dashboard stats | **Human-supervised newsroom** |
| 5 | Phase 5 public API | Search, SEO, caching | Public site on real data |
| 6 | Phase 6 briefing + newsletter | Launch hardening | **Public release** |

Buffer: week 1 is the most packed. If Phase 0 slips, keep Phase 0.5 on schedule (it unblocks the frontend) and move the website monitor collector from Phase 2 to Phase 3.

---

## 7. How We Work

**Per task**

1. Read the relevant PRD section and the `API_ROADMAP.md` entry.
2. Route the task (`.claude/CLAUDE.md` table) to `feature-dev-be` or `pipeline-dev` and load the listed skills.
3. Branch from `master`: `feat/<phase>-<short-name>`, e.g. `feat/p2-rss-collector`.
4. Implement with tests (unit next to source, e2e in `test/`, fixtures only, no live LLM or web calls).
5. Run `npm run lint`, `npx tsc -p tsconfig.json --noEmit`, `npm run test`, `npm run test:e2e`.
6. Run `code-review-be` on the change, then open a PR using the `pr-review` template.
7. On merge: tick the task here and the endpoint in `API_ROADMAP.md`; add an `API_ROADMAP.md` changelog entry if a public response shape changed.

**Definition of done (every task)**

- [ ] Follows `backend.md` (layers, no `any`/`as`, Zod validation, cursor pagination, named constants)
- [ ] Tests cover the happy path, validation errors and the relevant integrity rule
- [ ] Lint, type check, unit and e2e tests pass in CI
- [ ] Swagger documents new endpoints
- [ ] No editorial-integrity violation (see below)

**Editorial integrity checks (block the merge if any fails)**

1. Nothing but an authenticated editor action sets `PUBLISHED`.
2. Article text never enters the instruction part of a prompt and never picks tools, URLs or actions.
3. Every processed/published article has ≥1 `article_sources` row; uncited LLM output is rejected.
4. LLM output is schema-validated; unknown values stay `null`.
5. `verification_status` is kept and shown; unverified items are never presented as confirmed.
6. robots.txt, rate limits and terms are respected; only summaries and links are published.
7. The importance score only orders the queue.

---

## 8. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Sources without RSS change their HTML | Silent collection gaps | Health columns + alert on `consecutive_failures`; prefer RSS/API; website monitor only as fallback |
| LLM cost grows with volume | Budget | Rule-based pre-filter, cheapest model that passes fixtures, per-task model config, token logging |
| Hallucinated or uncited claims | Credibility | Citation check rejects output; human review; `prompt_version` for audits and reprocessing |
| Prompt injection in collected text | Wrong output, unsafe actions | Delimiters, no tool selection from content, injection fixtures in tests |
| Duplicate stories slip through | Repetitive feed | Hash + near-duplicate clustering; editor merge action; "0 duplicate publications" metric |
| Too few Hyderabad stories | Weak differentiation | Seed local sources early (T-Hub, IIIT-H, Telangana govt); track weekly count |
| Week 1 overload | Late start for everything | Phase 0.5 has priority; Phase 1 seed can trail by a day or two |
| Public shape changes break the frontend | Rework | Zod contract tests; changelog + notify frontend |

---

## 9. Open Decisions

Tracked in `API_ROADMAP.md` §6. They block these phases:

| # | Decision | Needed by |
| --- | --- | --- |
| 1 | Admin auth: own JWT vs. external provider | Phase 0 (week 1) |
| 2 | Frontend domains (CORS, cookies) | Phase 0, can default to localhost |
| 4 | Default LLM provider/models per task | Phase 3 (week 3) |
| 5 | Redis hosting | Phase 2 locally; production by week 6 |
| 3 | Newsletter email provider | Phase 6 (by week 5) |
| — | Hosting/deployment target | Week 5 |

---

## Changelog

| Date | Change |
| --- | --- |
| 2026-12-12 | Initial development plan |
| 2026-12-12 | Phase 0: own JWT confirmed; Redis and Docker deferred to Phase 2; separate test database |
| 2026-12-12 | Phase 2: added SSRF guard and robots.txt blocking tasks (from Phase 1 review) |
