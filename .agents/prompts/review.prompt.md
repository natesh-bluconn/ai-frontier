---
description: Review backend code against AI Frontier conventions
agent: code-review-be
---

# Review Backend Code

Review: **${input:target:File, module or diff to review}**

Check, in this order:

1. **Editorial integrity**: no auto-publish; untrusted article text kept out of instructions; LLM output Zod-validated; citations checked; `article_sources` kept; `/public` returns published content only
2. **Architecture**: thin controllers/processors; crons only enqueue (with a lock); ids in job payloads; no vendor LLM SDK outside `common/llm/providers`
3. **Pipeline reliability**: idempotent jobs, retries/backoff, `FAILED` recorded, failures isolated, dedupe before LLM
4. **Collection ethics**: robots.txt, rate limits, timeouts, no paywall bypass
5. **TypeScript**: `.js` imports, no `any`/`as`/`!`/enums, explicit return types
6. **API**: `@Roles`/`@Public`, Zod validation, cursor pagination, correct status codes
7. **Prisma**: no queries in loops, transactions for editorial changes, safe migrations
8. **Security**: no secrets, no `console.log`, no article bodies/prompts in logs
9. **Tests** (if present): Vitest, no real LLM/network, integrity cases covered

Output findings by severity: 🔴 CRITICAL, 🟠 MAJOR, 🟡 MINOR, 💡 SUGGESTION, each with `file:line`.
End with a verdict: ✅ Approve, 🔁 Request Changes, or ⛔ Reject.
