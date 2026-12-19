# 0001: Next.js foundation

- Status: CONFIRMED
- Date: 2026-12-19

## Context

The repository was empty. The implementation specification proposes a
Next.js + TypeScript modular monolith, and no existing architecture needs to
be preserved.

## Decision

Use Next.js App Router with TypeScript and npm. Keep framework-independent
domain logic outside route handlers as the application grows.

Use Vitest for deterministic unit and contract tests. CI must run lint,
typecheck, tests, and a production build from a clean checkout.

## Consequences

- The foundation has no live provider, authentication, database, or deployment
  integration.
- Gemini eligibility and hosting/billing risk remain explicit blockers.
- Future provider and persistence integrations must stay disabled until their
  corresponding owner decisions are resolved.
