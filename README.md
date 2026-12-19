# Haenko

Private, single-owner job-ad evaluation assistant. This repository starts with
a local-only Next.js foundation and deliberately does not enable live provider,
authentication, database, or deployment services.

## Development

Use the Node version in `.nvmrc`:

```bash
nvm use
npm ci
npm run dev
```

Open `http://localhost:3000`. `GET /api/health` returns a content-free status
response.

To run the Cloudflare-compatible vinext development server:

```bash
npm run dev:vinext
```

## Verification

```bash
npm run check
```

This generates Cloudflare binding types, runs lint, TypeScript checking,
Vitest, both production builds, and the production-dependency audit.

For the Workers production build:

```bash
npm run build:vinext
```

The server-only Workers AI adapter is not exposed through a route or UI.
The D1 quota migration is in `migrations/0001_ai_usage_quota.sql`; its
concurrency test runs with the local Vitest suite.

## Current feasibility decision

The selected strict-zero candidate is Cloudflare Workers AI on the Workers
Free plan, hosted on Cloudflare Workers with `vinext`.

See:

- [Cloudflare free-tier feasibility report](docs/feasibility/cloudflare-free-tier.md)
- [Cloudflare free-tier implementation plan](docs/plan/cloudflare-free-tier.md)

No live provider or deployment integration is enabled. Model quality and
database integration remain required before live use.
