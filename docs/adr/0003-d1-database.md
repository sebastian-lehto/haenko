# 0003: Cloudflare D1 database

- Status: ACCEPTED
- Date: 2026-12-19

## Context

The application uses Cloudflare Workers Free and Workers AI. The database
must remain free for the expected single-owner usage, require no payment
method, and work directly from a Worker.

Neon Free was considered, but it would introduce a separate provider and
serverless database connection path. Cloudflare D1 is already integrated
with the selected Worker platform.

## Decision

Use Cloudflare D1 as the Phase 1 database.

Use the EU jurisdiction for the database. Keep the database binding in
`cloudflare.config.ts` and apply SQL migrations through the repository
`migrations/` directory.

## Verification

On 2026-12-19:

- A `haenko` D1 database was created in the EU jurisdiction.
- The account had no payment method attached.
- `0001_ai_usage_quota.sql` applied successfully.
- `0002_app_schema.sql` applied successfully.
- A live `cf dev` Worker binding returned the `ai_neuron_quota` table from
  the remote D1 database.
- A direct remote D1 query returned the application tables:
  `users`, `profile_facts`, `preferences`, `eligibility_gates`, and
  `usage_ledger`.

The database remains within the D1 Free plan for the expected single-owner
usage. Free-plan limits must be rechecked before deployment.

## Consequences

- The application stays within the Cloudflare platform.
- The database uses SQLite semantics, not PostgreSQL.
- Prisma is not required for the current Phase 1 scope.
- The schema must remain simple and migrations must be reviewed.
- Raw advertisements, prompts, responses, letters, and profile content must
  not be stored.
- The database binding and migrations are testable from the Worker runtime.
