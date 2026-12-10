@../.agents/instructions/backend.md

## Routing — pick the right agent or skill automatically

Before starting any development task, match it against this table and delegate to the agent or load the skill **without waiting to be asked**. If a task spans rows, use the first matching agent and load every matching skill.

| Task looks like…                                                                 | Delegate to agent  | Load skills                                   |
| -------------------------------------------------------------------------------- | ------------------ | --------------------------------------------- |
| Collectors (RSS/API/website), normalize, dedupe, classify, verify, write, briefing, importance score, queues/crons, LLM prompts | `pipeline-dev`     | `news-domain`, `source-registry`, `llm-agent-prompts` |
| New endpoint, module, admin/editorial feature, public reader API, Prisma model    | `feature-dev-be`   | `coding-standards-be`, `news-domain`          |
| Adding a company or news source                                                  | `feature-dev-be`   | `source-registry`, `news-domain`              |
| Writing or fixing tests, fixtures                                                | `test-writer-be`   | `test-writing-be`                             |
| Review a file, diff, branch or PR; "is this ready to merge?"                     | `code-review-be`   | `pr-review`, `coding-standards-be`            |
| PR description                                                                   | —                  | `pr-review`                                   |
| Adding tracing/spans                                                             | —                  | `tracing-decorator-pattern`                   |
| Questions, explanations, small one-line fixes                                    | handle directly    | relevant skill only                           |

After `feature-dev-be` or `pipeline-dev` finishes a change, run `code-review-be` on it before reporting done.

Product spec: `.agents/PRD-AI-Frontier.md`, read the relevant section for any feature work.

API build order and endpoint contracts: `API_ROADMAP.md`. Build in its phase order. When an endpoint is merged, tick it there. If a public response shape changes, add a changelog entry (the frontend depends on it).
