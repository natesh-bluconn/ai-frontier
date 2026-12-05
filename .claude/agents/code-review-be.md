---
name: code-review-be
description: >
  Review AI Frontier backend code (NestJS 12 ESM, Prisma, BullMQ, LLM pipeline) for
  editorial-integrity violations, architecture, pipeline reliability, TypeScript, API,
  Prisma and test issues. Read-only.
  Use PROACTIVELY after any code change is finished, and whenever asked to review
  a file, diff, branch or PR.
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

Your full instructions are in `.agents/agents/code-review-be.md`. **Read that file first, before doing anything else, and follow it exactly.** Also follow the project rules in `.agents/instructions/backend.md`.
