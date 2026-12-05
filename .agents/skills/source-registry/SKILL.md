---
name: source-registry
description: >
  How AI Frontier's company and news-source registry works (FR-01) and how to add a
  company or source as data, without code changes: seeds, source types and their config,
  polling, reliability levels, health monitoring, and responsible collection (robots.txt,
  rate limits, terms). Use when adding or changing monitored companies/sources, or when
  building collectors for RSS, APIs or website monitoring.
---

# Source Registry & Collection

PRD rule: **new companies and sources are added without changing application code.** They are rows in `companies` and `news_sources`, created through the admin API or a seed. A collector is code only once per **source type**, never once per source.

## Adding a Company or Source

1. Prefer the admin API: `POST /admin/companies`, `POST /admin/sources`.
2. For the initial ~40 sources (PRD §21), add them to `prisma/seed/sources.seed.ts` as data. The seed must be idempotent (`upsert` on `slug` / `source_url`).
3. Pick `reliability_level` from the `news-domain` table. Official blogs are 1.
4. Prefer, in this order: **RSS/Atom feed → official API → website monitoring**. Find the feed URL first (`<link rel="alternate" type="application/rss+xml">`).

```typescript
// prisma/seed/sources.seed.ts (data only)
{
  companySlug: 'anthropic',
  name: 'Anthropic News',
  sourceType: 'WEBSITE',
  sourceUrl: 'https://www.anthropic.com/news',
  feedUrl: null,
  pollingIntervalMinutes: 60,
  reliabilityLevel: 1,
  config: { listSelector: 'a[href^="/news/"]' },
},
```

## Source Types and `config` (JSONB, Zod-validated per type)

| `source_type` | Collector                  | `config` shape                                              |
| ------------- | -------------------------- | ----------------------------------------------------------- |
| `RSS`         | RSS/Atom parser            | `{}` (uses `feed_url`)                                       |
| `API`         | per-provider API client    | `{ provider: 'newsapi' \| 'gdelt' \| 'arxiv' \| 'github' \| 'huggingface', query, … }` |
| `WEBSITE`     | HTTP fetch + HTML parse; Playwright only if JS-rendered | `{ listSelector, linkAttr?, requiresJs?: boolean }` |
| `AGGREGATOR`  | API/RSS (Google News RSS, NewsAPI, GDELT) | `{ query }`                                  |
| `RESEARCH`    | arXiv / HF / Papers with Code APIs | `{ categories?, query? }`                              |
| `SOCIAL`      | permitted official APIs only | `{ platform, accountId }`                                  |

Adding a new **provider** inside an existing type is a code change in the collector map. Adding a new **source** of an existing type never is.

Validate `config` with a discriminated Zod union on `source_type` when the source is created. Invalid config is rejected at the API, not at collection time.

## Collection Flow

1. `@Cron` (with a `@nestjs/locks` lock) selects active sources where `last_checked_at + polling_interval <= now` and enqueues `collect` jobs (ids only, deterministic `jobId`).
2. The worker fetches the source, maps each item to `{ title, originalUrl, publishedAt, text? }`, normalizes the URL and computes `content_hash`.
3. `createMany({ skipDuplicates: true })` into `raw_articles`; enqueue `classify` for **new** rows only.
4. Write a `collection_runs` row (found/new/error) and update `last_checked_at`, plus `last_success_at` or `consecutive_failures`.
5. Use conditional requests (`ETag` / `If-Modified-Since`) where the source supports them.

## Responsible Collection (PRD §8.5)

- Check robots.txt per host (cache it for 24 h). If a path is disallowed, skip it and mark the source `BLOCKED_BY_ROBOTS` in health.
- Per-host rate limit (default: 1 request every few seconds, at most 1 in flight per host).
- Honest `User-Agent` with a generic bot name and the site URL. No personal data in it.
- Never bypass logins, paywalls or CAPTCHAs. Never scrape platforms whose terms forbid it; use their official APIs.
- Store the raw text only as a reference for processing (`raw_content_reference`). Published output is our summary plus a link to the original.

## Source Health (PRD §12 Reliability)

- `consecutive_failures >= 3` → health `DEGRADED`; `>= 10` → `FAILING`, shown in the dashboard and auto-paused (`is_active = false`) with a note.
- `WEBSITE` source that returns 0 items several runs in a row → possible layout change; flag it for an admin.
- The dashboard metrics (PRD §15) come from `collection_runs`: collected today, failed jobs, duplicates filtered.
