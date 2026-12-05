---
description: Explain code or architecture in the codebase
agent: ask
---

# Explain Code

Explain how this works: **${input:target:Module, service, queue or feature to explain}**

## What to Cover

1. **Purpose**: which PRD feature / FR id it implements
2. **Entry point**: HTTP endpoint (`/admin` or `/public`), cron, or BullMQ processor
3. **Pipeline position**: collect → normalize → classify → dedupe/verify → write → editorial → publish → distribute
4. **Data flow**: controller/processor → service → repository → Prisma tables
5. **Statuses**: which `collection_status` / `processing_status` / `editorial_status` transitions happen
6. **External calls**: LLM tasks (which model tier), HTTP fetching, email
7. **Queues & retries**: queue names, job ids, attempts/backoff, failure handling
8. **Integrity safeguards**: where untrusted content, citations and publish permissions are handled

Be concise and use bullet points. Cite `file:line`.
