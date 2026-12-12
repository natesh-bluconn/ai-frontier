---
name: news-domain
description: >
  AI Frontier domain model and vocabulary: news categories, announcement types, geographic
  regions, source types and reliability levels, verification and editorial statuses, the
  importance-score formula, and the PRD §14 data model. Use whenever you design a Prisma
  model, a Zod schema, a classifier prompt, a filter, or any code that names these concepts,
  so values stay consistent across the pipeline.
---

# AI Frontier Domain Model

Source of truth: `.agents/PRD-AI-Frontier.md`. Define the constants below **once** in `src/common/domain/` and import them everywhere. Prisma enums are fine for DB columns. TS code uses `const` maps.

## Pipeline Statuses

| Field                                  | Values                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------- |
| `raw_articles.collection_status`       | `COLLECTED`, `NORMALIZED`, `DUPLICATE`, `FILTERED_OUT`, `QUEUED`, `FAILED` |
| `processed_articles.processing_status` | `PENDING`, `CLASSIFIED`, `VERIFIED`, `DRAFTED`, `FAILED`               |
| `processed_articles.verification_status` | `OFFICIAL`, `REPORTED`, `UNVERIFIED`, `RUMOUR`, `CONFLICTING`         |
| `editorial_status`                     | `AWAITING_REVIEW`, `IN_EDIT`, `APPROVED`, `REJECTED`, `REPROCESS_REQUESTED`, `PUBLISHED`, `UNPUBLISHED` |

Allowed editorial transitions (anything else → `ConflictException`):

```text
AWAITING_REVIEW → IN_EDIT | APPROVED | REJECTED | REPROCESS_REQUESTED
IN_EDIT         → AWAITING_REVIEW | APPROVED | REJECTED
APPROVED        → PUBLISHED            (editor action only)
PUBLISHED       → UNPUBLISHED          (editor action only)
REPROCESS_REQUESTED → (processing pipeline) → AWAITING_REVIEW
```

## Categories (PRD §6)

`GLOBAL_AI`, `HYDERABAD_AI`, `INDIA_AI`, `AI_COMPANIES`, `AI_MODELS`, `AI_TOOLS`, `AI_RESEARCH`, `AI_STARTUPS`, `AI_ENGINEERING`, `AI_BUSINESS`, `AI_POLICY`, `AI_INTERVIEWS`

An article has one **primary** category and may have more secondary ones.

## Announcement Types (PRD §9 agent 2)

`MODEL_RELEASE`, `PRODUCT_LAUNCH`, `RESEARCH`, `FUNDING`, `STARTUP`, `POLICY`, `DEVELOPER_TOOLS`, `INFRASTRUCTURE`, `PARTNERSHIP`, `EVENT`, `OTHER`

## Geographic Region (PRD §5)

`HYDERABAD`, `INDIA`, `GLOBAL`. An article set to `HYDERABAD` also counts for `INDIA` in filters. Store `country` (ISO 3166-1 alpha-2) separately when it is known.

## Companies

`companies.category` (PRD §7 groups):

| Value | PRD group |
| ----- | --------- |
| `AI_LAB` | 7.1 research and model companies |
| `BIG_TECH` | 7.2 big technology companies |
| `AI_INFRASTRUCTURE` | 7.3 chips and compute |
| `DEVELOPER_TOOLS` | 7.4 AI developer tools |
| `GENERATIVE_MEDIA` | 7.5 image, audio and video AI |
| `INDIA_ECOSYSTEM` | 7.6 Indian AI startups and companies |
| `HYDERABAD_ECOSYSTEM` | 7.6 Hyderabad startups and hubs (e.g. T-Hub) |
| `ACADEMIC_INSTITUTION` | 7.6 universities and research institutes |
| `GOVERNMENT` | 7.6 government bodies and initiatives |

## Sources

`source_type`: `RSS`, `API`, `WEBSITE`, `AGGREGATOR`, `RESEARCH` (arXiv, HF, GitHub), `SOCIAL`

`reliability_level` (PRD §8.6, 1 = most reliable):

| Level | Meaning                                     |
| ----- | ------------------------------------------- |
| 1     | Official company announcement               |
| 2     | Official research publication / documentation |
| 3     | Government / institutional announcement     |
| 4     | Established technology publication          |
| 5     | Reputable industry analyst                  |
| 6     | Verified social media announcement          |
| 7     | Unverified community discussion             |

An item from level 6–7 alone can never be `OFFICIAL`. It is `UNVERIFIED` or `RUMOUR` until a level 1–3 source confirms it.

Source health (derived from `consecutive_failures`, never stored): `NEVER_CHECKED` (no `last_checked_at`, < 3 failures), `HEALTHY` (< 3), `DEGRADED` (3–9), `FAILING` (≥ 10). Thresholds live in `src/common/domain/sources.ts`.

## Importance Score (PRD §16)

The LLM scores each criterion 1–10, and **code** computes the weighted score. Do not trust a single number from the model.

```typescript
export const IMPORTANCE_WEIGHTS = {
  industryImpact: 0.3,
  technicalSignificance: 0.25,
  audienceRelevance: 0.2,
  novelty: 0.15,
  sourceReliability: 0.1,
} as const;

// sourceReliability is derived from reliability_level, not from the LLM:
// level 1 → 10, level 7 → 1 (linear)
```

Round to one decimal. Use the score only to order the editorial queue. A score ≥ 8 marks a story "surface immediately".

## Data Model (PRD §14)

Tables use snake_case via `@@map`; models are PascalCase. All ids are UUIDs, and every table has `created_at`/`updated_at`.

| Table                | Key columns                                                                   | Constraints |
| -------------------- | ----------------------------------------------------------------------------- | ----------- |
| `companies`          | name, slug, website, headquarters, country, category, description, is_active | unique slug |
| `news_sources`       | name, company_id?, source_url, feed_url?, source_type, polling_interval_minutes, reliability_level, is_active, last_checked_at, last_success_at, consecutive_failures, config (JSONB) | unique source_url |
| `raw_articles`       | source_id, title, original_url, published_at?, collected_at, content_hash, raw_content_reference, collection_status | unique original_url (normalized), index content_hash |
| `stories`            | canonical cluster for one announcement (dedupe target)                        | |
| `processed_articles` | raw_article_id, story_id, company_id?, category, announcement_type, geographic_region, headline, summary, explanation, developer_implications?, business_implications?, importance_score, importance_breakdown (JSONB), verification_status, processing_status, editorial_status, llm_model, prompt_version | |
| `article_sources`    | article_id, source_url, source_type, source_title, relevance (`PRIMARY`/`SUPPORTING`/`CONTRADICTING`) | ≥1 PRIMARY per article |
| `published_articles` | article_id, slug, headline, article_body, seo_title, seo_description, editorial_status, published_at, approved_by | unique slug |
| `editorial_history`  | article_id, actor_id, from_status, to_status, note, diff (JSONB)              | append-only |
| `collection_runs`    | source_id, started_at, finished_at, status, items_found, items_new, error     | source health |
| `briefings`          | edition_date, type (`DAILY`/`WEEKLY`), content, status                        | unique (edition_date, type) |

Always record `llm_model` and `prompt_version` on LLM-produced rows so output can be audited and reprocessed.

## URL Normalization (for dedupe)

Before hashing or storing `original_url`: lowercase the host, drop the fragment, drop `utm_*`, `ref`, `fbclid` and `gclid` params, sort the remaining params, and strip the trailing slash. `content_hash` = SHA-256 of normalized title + first 2,000 chars of normalized text.
