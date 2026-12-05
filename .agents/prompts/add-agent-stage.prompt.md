---
description: Add or change an AI pipeline stage (classify, dedupe/verify, write, distribute)
agent: pipeline-dev
---

# Add / Change Pipeline Stage

Stage: **${input:stage:Describe the stage or change (e.g. "verification agent flags conflicting claims")}**

Follow the `pipeline-dev` agent rules and the `llm-agent-prompts` skill.

## Steps

1. Define the contract: input ids, DB reads, DB writes, status transitions, next queue.
2. Define the Zod output schema (nullable for unknowns, `news-domain` enums) and the versioned prompt constant (`PROMPT_VERSION`).
3. Build the prompt with instructions in the system message only; delimit and escape article text; numbered sources for citations.
4. Implement the service (validate → retry once → `FAILED`), processor (ids in, deterministic `jobId`, attempts/backoff) and queue registration.
5. Add pre-filters so duplicate or irrelevant items never reach the LLM.
6. Store `llm_model` and `prompt_version` on the output rows.
7. Tests with LLM fixtures: valid, invalid schema, unknown citation, injection, and re-run idempotency.
8. Run lint, type check and tests. Report the expected tokens per item and the model tier.

This stage must **not** set `PUBLISHED`.
