---
description: Add a monitored company or news source to the registry (data, not code)
agent: feature-dev-be
---

# Add Source

Add: **${input:source:Company and/or source (e.g. "Mistral AI news page", "T-Hub blog RSS")}**

Follow the `source-registry` skill.

## Steps

1. Find the best official channel, in order: RSS/Atom feed → official API → website page. Confirm the URL resolves and check robots.txt for the path.
2. Ensure the company exists in `companies` (slug, website, headquarters, country, category). If not, add it.
3. Choose `source_type`, `polling_interval_minutes` (official blogs: 60; aggregators: 30; research: 360) and `reliability_level` from `news-domain`.
4. For `WEBSITE`, write `config` (e.g. `listSelector`) and test it against a saved HTML fixture.
5. Add the entry to `prisma/seed/sources.seed.ts` (idempotent upsert), or call `POST /admin/sources` if the API exists.
6. Do **not** change collector code unless this is a new API **provider**. In that case, add the provider to the collector map with tests.
7. Report the source's URL, type, reliability level, robots.txt result and polling interval.
