# 0002: Cloudflare free-tier candidate

- Status: ACCEPTED FOR PHASE 0
- Date: 2026-12-19

## Context

The Gemini paid route requires an active GCP billing account. The owner
accepted a conservative €5 estimate plus alerts, but later requested a
strict €0 alternative with no payment method.

The repository is empty and no live provider or deployment is enabled.

## Decision

Pursue Cloudflare Workers AI on the Workers Free plan and host the full-stack
Next.js application on Cloudflare Workers through `vinext`. Cloudflare Pages
is not the selected path because the application needs server routes and
middleware.

Use only free models and keep the account on the Workers Free plan. Do not add
a payment method or enable a paid Workers plan, paid model, AI Gateway
credits, or another provider.

## Rationale

- Workers Free has no paid subscription.
- Workers AI has a 10,000-Neuron daily free allocation.
- Further operations fail when the free allocation is exhausted.
- Cloudflare recommends `vinext` for full-stack Next.js on Workers.
- The current usage estimate is below the free daily allocation.

## Consequences

- `vinext` is beta and requires compatibility verification.
- Model quality for Finnish and English is unproven.
- Free-tier limits can change and must be rechecked.
- The database choice remains open.
- The no-card account setup is confirmed by the owner and should be rechecked
  before deployment.
- Paid Gemini and GCP hosting remain disabled.

## Verification record

On 2026-12-19, the owner confirmed:

- the Cloudflare account is on Workers Free;
- no payment method is attached.

Repository verification:

- `npx vinext check` reported 93% compatible with no blocking issues;
- `npm run check` passed;
- `npm run build:vinext` passed;
- `npm audit --omit=dev` reported zero vulnerabilities.

This verification authorizes the Phase 0 proof only. It does not authorize
live provider calls or deployment.
