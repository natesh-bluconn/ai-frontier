---
description: Run oxlint and the TypeScript type checker and fix issues
agent: feature-dev-be
---

# Lint and Type Check

Run lint and type checks: **${input:target:Files or 'all' for whole project}**

## Commands

```bash
npm run lint                                   # whole project (oxlint --type-aware src/ test/)
npx oxlint --type-aware --fix <file...>        # specific files
npx tsc -p tsconfig.json --noEmit              # type check
npx prettier --check "src/**/*.ts" "test/**/*.ts"
```

## Steps

1. Run on the given files, or on the whole project if none were given.
2. For each error, show file:line and the message, fix it following `coding-standards-be`, and re-run.
3. Continue until clean, or report what cannot be fixed automatically and why.
