---
name: pr-review
description: >
  PR review skill for the AI Frontier backend. Use when writing PR descriptions, reviewing
  pull requests, or deciding whether code is merge-ready. Includes the PR template, reviewer
  checklist (architecture, TypeScript, pipeline/queue safety, LLM safety, editorial integrity)
  and merge criteria.
---

# PR Review — AI Frontier

## PR Title Format

```text
<change type>: <short description>
```

e.g. `feat: RSS collector with per-host rate limiting`, `fix: dedupe ignores utm params`.

Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, `style`

## PR Description Template

```markdown
## Description

- What changed and why. Link the PRD section / FR id (e.g. FR-05 duplicate detection).

## Pipeline Impact

- Stage(s) touched: collect / classify / dedupe-verify / write / editorial / publish / distribute / public
- Migrations: yes/no · New env vars: … · New queues/crons: …

## Type of Change

- [ ] feat · [ ] fix · [ ] docs · [ ] refactor · [ ] perf · [ ] test · [ ] build · [ ] ci · [ ] chore · [ ] revert · [ ] style

## Developer Checklist ✅

- [ ] No `console.log`; Logger used
- [ ] No DB queries inside loops
- [ ] Business logic only in services (not repositories, processors or `common/*`)
- [ ] Inputs validated with Zod; LLM output validated with Zod
- [ ] No path auto-publishes; publishing stays an editor action
- [ ] Article content treated as untrusted in prompts
- [ ] Every generated claim/article keeps its original source link
- [ ] Jobs are idempotent (deterministic jobId / unique constraints) and retry safely
- [ ] Tests added; no real LLM/network calls in tests
- [ ] Rebased on `master`
```

## Merge Criteria

- `npm run lint`, `npx tsc --noEmit`, `npm run test`, `npm run test:e2e`, `npm run build` all pass
- At least 1 approval, no unresolved `[blocking]` comments
- Migration reviewed (no edits to applied migrations, safe for existing rows)

## Reviewer Checklist

### Architecture

- [ ] Thin controllers; services own the logic; repositories only query
- [ ] Processors only unpack the job and call a service
- [ ] Cron handlers only enqueue (and hold a lock)
- [ ] Job payloads carry ids, not article bodies

### Editorial Integrity (blocking if violated)

- [ ] Nothing sets `PUBLISHED` except the editor approve/publish endpoint (roles enforced)
- [ ] Article text sits only inside delimited user content, never in system instructions
- [ ] LLM output schema-validated; unknown facts stay `null`
- [ ] Citations checked against supplied sources
- [ ] `verification_status` respected; unverified content not shown as confirmed
- [ ] `/public/*` routes return only published content

### Collection

- [ ] robots.txt, per-host rate limit, timeouts
- [ ] One failing source cannot break the run
- [ ] Duplicates rejected before any LLM call

### TypeScript

- [ ] No `any`, no `as`/`!`, no TS enums
- [ ] `.js` extensions on relative imports
- [ ] Explicit return types; object params

### Security

- [ ] No secrets in code or logs (API keys, DB URLs)
- [ ] Admin routes require auth + role

## Comment Conventions

- **`[blocking]`**: must fix before merge
- **`[non-blocking]`**: good to fix, won't hold the PR
- **`[question]`**: asking for clarification
- **`[nit]`**: tiny style point, author's call
- **`[integrity]`**: editorial-integrity concern; always blocking
