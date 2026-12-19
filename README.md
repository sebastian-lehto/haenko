# Haenko

Private, single-owner job-ad evaluation assistant. The application now has a
live test deployment, owner-only Google sign-in, D1 persistence, and an
editable profile editor.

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

The server-only Workers AI adapter is available for the Phase 0 evaluation
runner. D1 migrations are in `migrations/`; the quota concurrency and profile
schema tests run with the local Vitest suite.

## Current feasibility decision

The selected strict-zero candidate is Cloudflare Workers AI on the Workers
Free plan, hosted on Cloudflare Workers with `vinext`.

See:

- [Cloudflare free-tier feasibility report](docs/feasibility/cloudflare-free-tier.md)
- [Cloudflare free-tier implementation plan](docs/plan/cloudflare-free-tier.md)

The test Worker is deployed at
`https://haenko.sebastian-lehto.workers.dev`. Live Google sign-in and profile
editor behavior have been manually verified. A final application phase remains
for the analysis pipeline, culture/gates, ATS, and letter generation.
