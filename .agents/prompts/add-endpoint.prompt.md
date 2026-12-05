---
description: Add a new endpoint to an existing NestJS module
agent: feature-dev-be
---

# Add Endpoint

Add a new endpoint: **${input:endpoint:Describe the endpoint (e.g. POST /admin/articles/:id/approve)}**

## Steps

1. Read the module's controller, service, repository, schemas and types to match the pattern.
2. Decide the audience:
   - `/admin/...`: newsroom API, `@Roles(ROLE.EDITOR, ROLE.ADMIN)` (or `ROLE.ADMIN` only for source/company management)
   - `/public/...`: reader API, `@Public()`, must return `PUBLISHED` content only
3. Controller: HTTP method decorator, Swagger `@ApiOperation`/`@ApiResponse`, `@Body({ schema })` / `@Query({ schema })` with a Zod schema in `<module>.schemas.ts`.
4. Service: guard clauses, NestJS exceptions. For status changes, enforce the allowed editorial transitions (`news-domain` skill): 409 on an illegal transition, 422 when publishing without a source. Write an `editorial_history` row in the same transaction.
5. Repository method if a new query is needed (no queries in loops).
6. List endpoints: cursor pagination with the `{ data, links, totalCount }` shape.
7. Add unit tests (next to the service) and an E2E case for auth (403) + the happy path.
8. Run `npm run lint` and `npx tsc -p tsconfig.json --noEmit`.

**Never** add an endpoint or option that publishes without an editor action.
