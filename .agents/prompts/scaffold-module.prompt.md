---
description: Scaffold a complete NestJS module with controller, service, repository, schemas
agent: feature-dev-be
---

# Scaffold NestJS Module

Scaffold a module for: **${input:resourceName:Resource name in kebab-case (e.g. news-sources, companies, briefings)}**

## Steps

1. Read existing modules in `src/modules/` (if any) and the `coding-standards-be` / `news-domain` skills.
2. Create `src/modules/<name>/`:
   - `<name>.module.ts`: imports `PrismaModule` (+ `BullModule.registerQueue` / `LlmModule` if needed)
   - `<name>.controller.ts`: `/admin/<name>` with `@Roles(...)` and/or `/public/<name>` with `@Public()`; Swagger decorators
   - `<name>.service.ts`: business logic on DOs, guard clauses, NestJS exceptions
   - `<name>.repository.ts`: Prisma only, `toDO()`, returns `null` when not found
   - `<name>.schemas.ts`: Zod `create…BodySchema`, `update…BodySchema` (`.partial()`), `get…QuerySchema` (cursor + filters)
   - `<name>.types.ts`: DO interfaces, params, cursor type
   - `<name>.processor.ts`: only if the module consumes a queue
   - `<name>.service.spec.ts`: unit tests
3. CRUD as appropriate: list (cursor pagination), get by id/slug, create, update (PATCH), delete or deactivate (prefer `is_active = false` for registry data).
4. Register the module in `src/app.module.ts`. ESM: relative imports end in `.js`.
5. If a Prisma model is missing, use the `/prisma-model` command, or add `prisma/models/<area>.prisma` following PRD §14 and migrate.
6. Run `npm run lint`, `npx tsc -p tsconfig.json --noEmit` and `npm run test`.
