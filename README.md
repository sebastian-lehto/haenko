# Haenko

Haenko helps evaluate pasted job advertisements against an approved profile.
It extracts requirements, estimates fit, suggests relevant ATS keywords, and
can draft an editable cover letter.

## Stack

- Next.js application built for Cloudflare Workers with vinext
- Workers AI for extraction, matching support, and cover-letter drafts
- D1 for profile facts, preferences, and quota accounting
- Owner-only Google authentication

The app is designed around the Cloudflare Workers Free plan and a private,
single-owner profile. Profile facts and saved application records are
persisted in D1. Analyses and letters are saved only when the owner chooses
to keep them as an application.

## Development

Use the Node version from `.nvmrc`:

```bash
nvm use
npm ci
npm run dev
```

Open `http://localhost:3000`. To run the Cloudflare-compatible vinext server:

```bash
npm run dev:vinext
```

## Verification

```bash
npm run check
```

This generates Cloudflare types, runs lint, builds, type checks, tests, and
checks production dependencies. To build the Workers app directly:

```bash
npm run build:vinext
```

## Project notes

- D1 migrations are in `migrations/`.
- The Cloudflare free-tier feasibility decision and supporting evidence are in
  [`docs/feasibility/cloudflare-free-tier.md`](docs/feasibility/cloudflare-free-tier.md).
- Active product plans are in `docs/plan/`.
- The current roadmap covers configurable job-family questionnaires, profile
  presentation, saved applications, technical requirement matching, and
  permitted job-ad discovery. See the individual plans in `docs/plan/`.
- `Coding_Agent_Implementation_Specification.md` and
  `Human_Readable_Project_Plan.docx` are the original project planning
  documents; current implementation details are maintained in this README and
  the ADRs.
