---
description: Write Vitest unit or E2E tests for a NestJS service, processor or module
agent: test-writer-be
---

# Write Tests

Write tests for: **${input:target:File or module to test (e.g. src/modules/collection/collection.service.ts)}**

## Steps

1. Read the source to understand its inputs, outputs, dependencies and layer.
2. Choose the test type:
   - service / processor / collector / LLM agent → unit test next to it: `<name>.spec.ts`
   - HTTP endpoints → `test/<module>/<module>.e2e-spec.ts`
3. Mock only boundaries (`LLM_CLIENT`, HTTP fetcher, queues, clock) with `vi.fn()`; load fixtures from `test/fixtures/`.
4. Cover: happy path, validation, not found, auth 403, edge cases, retry/failure semantics, and the integrity cases whenever processing or publishing is involved.
5. Run `npm run test` (or `npm run test:e2e`) and `npm run lint`.
