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

## Verification

```bash
npm run check
```

This runs lint, TypeScript checking, Vitest, and a production build.

## Blockers

The following are intentionally unresolved and block live integration:

- Gemini Developer API Free Tier eligibility for the exact private, developer-only
  EEA hosting scenario.
- Hosting/database billing, card, and spend-risk approval.

Do not enable live Gemini calls or paid services until those decisions are
resolved and recorded in an ADR.
