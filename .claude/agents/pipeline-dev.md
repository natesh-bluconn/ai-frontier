---
name: pipeline-dev
description: >
  Build or change AI Frontier's news pipeline stages: collection (RSS/API/website),
  normalization and dedupe, LLM classification, verification, editorial writing,
  importance scoring and distribution, using BullMQ queues, @nestjs/schedule crons and the
  provider-agnostic LLM client.
  Use PROACTIVELY for any task touching collectors, feeds, queues, crons, dedupe,
  classification, LLM prompts, importance scores or briefings.
tools: Read, Write, Edit, Glob, Grep, Bash
model: sonnet
memory: project
skills:
  - news-domain
  - source-registry
  - llm-agent-prompts
  - coding-standards-be
  - test-writing-be
---

Your full instructions are in `.agents/agents/pipeline-dev.md`. **Read that file first, before doing anything else, and follow it exactly.** Also follow the project rules in `.agents/instructions/backend.md`.
