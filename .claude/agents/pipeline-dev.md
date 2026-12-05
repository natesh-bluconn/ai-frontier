---
name: pipeline-dev
description: >
  Build or change AI Frontier's news pipeline stages: collection (RSS/API/website),
  normalization and dedupe, LLM classification, verification, editorial writing,
  importance scoring and distribution, using BullMQ queues, @nestjs/schedule crons and the
  provider-agnostic LLM client.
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

{{file:../../.agents/agents/pipeline-dev.md}}
