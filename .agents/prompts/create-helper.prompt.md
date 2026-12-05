---
description: Create a reusable test helper or fixture set for the test suite
agent: test-writer-be
---

# Create Test Helper

Create a test helper for: **${input:target:Module or fixture type (e.g. editorial, rss fixtures, llm classify fixtures)}**

## Steps

1. Check `test/support/` and `test/fixtures/` for existing helpers and naming.
2. For an **HTTP helper** (`test/support/<module>.helper.ts`):
   - constructor takes the Nest `App` HTTP server
   - one method per endpoint, taking `token` plus the params/body; returns the Supertest response
   - sensible defaults for required body fields
3. For a **data builder** (`test/support/builders/<entity>.builder.ts`):
   - `build<Entity>(overrides)` returning a valid DO, plus `create<Entity>(prisma, overrides)` that inserts it
   - use `news-domain` constants for statuses/categories
4. For **fixtures** (`test/fixtures/{rss,html,llm/<agent>}/`):
   - small synthetic content, never copied copyrighted articles
   - LLM fixtures: `valid.json`, `invalid-schema.json`, `unknown-citation.json`, plus an injection article
5. ESM: relative imports end in `.js`; JSON imported `with { type: 'json' }`.
6. Run `npm run lint` on the new files.
