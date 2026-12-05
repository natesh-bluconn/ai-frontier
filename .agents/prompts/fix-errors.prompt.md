---
description: Fix TypeScript, oxlint and Vitest errors in the codebase
agent: feature-dev-be
---

# Fix Errors

Fix all errors in: **${input:target:File path or 'all' for whole project}**

## Steps

1. Type check: `npx tsc -p tsconfig.json --noEmit`
2. Lint: `npm run lint` (oxlint, type-aware)
3. Tests, if relevant: `npm run test`
4. For each error:
   - find the root cause; never silence it with `any`, `as`, `!`, `// @ts-ignore` or lint-disable comments
   - common ESM cause: a relative import missing its `.js` extension
   - Prisma types come from the generated client (see `output` in `prisma/models/schema.prisma`); run `npx prisma generate` after schema changes
   - tests use `vi.*`, never `jest.*`
5. Re-run all three commands until they are clean, then report anything left over.
