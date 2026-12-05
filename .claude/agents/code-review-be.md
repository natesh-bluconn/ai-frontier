---
name: code-review-be
description: >
  Review AI Frontier backend code (NestJS 12 ESM, Prisma, BullMQ, LLM pipeline) for
  editorial-integrity violations, architecture, pipeline reliability, TypeScript, API,
  Prisma and test issues. Read-only.
tools: Read, Glob, Grep, Bash
disallowedTools: Write, Edit
model: sonnet
memory: project
skills:
  - coding-standards-be
  - news-domain
  - llm-agent-prompts
  - source-registry
---

{{file:../../.agents/agents/code-review-be.md}}
