# Cloudflare Free-Tier Feasibility Report

- Status: COMPLETE
- Date: 2026-12-19
- Decision: use Cloudflare Workers AI and Cloudflare Workers hosting for the
  single-owner application while retaining the strict €0 target

## Executive decision

Pursue the Cloudflare Workers Free plan with Workers AI free models.

This is the strongest current candidate for the owner's strict €0 target:

- Workers Free is the default plan and has no paid subscription.
- Workers AI provides 10,000 Neurons per day at no charge.
- Once the free daily allowance is exhausted, further operations fail rather
  than automatically switching to paid usage.
- The owner has confirmed that the account stays on the free plan without a
  payment method.
- The current Next.js app can be deployed on Cloudflare Workers through
  `vinext`, which Cloudflare currently recommends for full-stack Next.js.

This report records the feasibility decision and its validation evidence.
The owner confirmed the account is on Workers Free with no payment
method. `vinext` compatibility and both production builds are now verified.
Model quality and database integration still require verification.

## Current official evidence

### Hosting

Cloudflare's Workers Free plan includes:

- 100,000 requests per day
- 10 milliseconds of CPU time per invocation
- No charge for the free plan

Cloudflare's Next.js guide recommends `vinext` on Workers for full-stack
applications, including App Router, route handlers, server components,
server actions, and middleware. `vinext` is in beta and requires a
compatibility check before adoption.

Cloudflare Pages supports static Next.js exports. The full-stack Next.js
application in this repository should use Workers with `vinext`, not a static
Pages export.

Sources:

- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/

### AI provider

Workers AI documents a free daily allocation of 10,000 Neurons. Further
operations fail when the allowance is exhausted. The free plan must remain
selected; paid models and a Workers Paid plan are separate paths.

Current free-model candidates in the official pricing table include:

- `@cf/meta/llama-3.3-70b-instruct-fp8-fast`
- `@cf/google/gemma-3-12b-it`

The app reserves 75 Neurons per AI call toward its 10,000-Neuron daily guard.
This estimate was recalibrated on 2026-12-21: the dashboard showed about 1,970
actual Neurons while D1 recorded 32 calls reserved at 305 each. That is about
62 actual Neurons per call; 75 keeps roughly 22% headroom.

To recalibrate later, compare the Cloudflare dashboard and D1 for the same UTC
day. While the reservation is unchanged for that day, provider call count is
`ai_neuron_quota.neurons / reservationNeuronsPerCall`. Set
`AI_QUOTA_POLICY.reservationNeuronsPerCall` in `src/server/ai/quota-policy.ts`
to `ceil(actual dashboard Neurons / call count * 1.2)`. The internal counter is
an estimate, not Cloudflare's actual usage. Both daily counters use UTC days.

The earlier live smoke request consumed 3.639 Neurons for 52 prompt tokens and
11 completion tokens.

Sources:

- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers-ai/platform/limits/

### Database

The current application has no database integration. The database decision
must preserve the strict €0 target.

Two candidates remain:

1. **Neon Free**: permanent free plan, no credit card required, PostgreSQL,
   scale-to-zero, 100 CU-hours per project, 1 GB storage, and 5 GB public
   egress per project.
2. **Cloudflare D1**: free SQLite storage and operations on the Workers
   account, but it would diverge from the specification's PostgreSQL
   assumption and require a new persistence design.

Neon is the preferred compatibility candidate because it preserves
PostgreSQL. D1 is the preferred strict-zero candidate if no-card Neon
integration cannot be made reliable.

Source:

- https://neon.com/pricing

## Cost and control assessment

### Strict €0 control

The strict-zero architecture is:

1. Stay on the Workers Free plan.
2. Use only Workers AI models that are available without the Workers Paid
   plan.
3. Do not add a payment method to the Cloudflare account.
4. Enforce an application-level daily Neuron budget below the 10,000-Neuron
   free allocation.
5. Disable provider calls visibly when the application budget is exhausted.
6. Never use paid models, paid AI Gateway credits, or a paid Workers plan.

The 10,000-Neuron daily limit is an automatic hard limit for the free
allocation. The application should still keep a lower internal budget because
the exact model usage is not known until a live contract test.

### Expected usage

The owner's current expectation is no more than 50 listings per month and up
to 25 cover letters per month.

At the rough Llama 3.1 8B sizing above:

- 50 listings with 3 model calls each would use about 45,750 Neurons.
- 25 letters with 2 model calls each would use about 15,250 Neurons.
- Total: about 61,000 Neurons per month, or about 2,033 Neurons per day.

This is a sizing estimate. It assumes 30,000 characters of input and
1,500 output tokens per call. It does not prove model quality or exact
provider accounting.

The estimate is comfortably below 10,000 Neurons/day, but the application
must enforce a lower limit and fail visibly rather than relying on this
estimate.

## Risks and unresolved items

| Item | Status | Required verification |
|---|---|---|
| No-card Cloudflare account setup | CONFIRMED BY OWNER | Workers Free active; no payment method attached |
| `vinext` compatibility | CONFIRMED NO BLOCKING ISSUES | `npx vinext check` reported 93% compatible and no blocking issue |
| Next.js 16 behavior | CONFIRMED | Existing `npm run check` and `npm run build:vinext` pass |
| Finnish/English model quality | NEEDS VERIFICATION | Run the labelled 15-ad Phase 0 set |
| Structured-output reliability | NEEDS VERIFICATION | Contract tests for valid, malformed, and blocked responses |
| Free-tier quota stability | ASSUMED | Record current limits and re-check before deployment |
| Database choice | CONFIRMED D1 | EU database created, migration applied, live binding verified |
| Authentication | NEEDS CLARIFICATION | Verify Better Auth compatibility with the selected Worker runtime |

## Live smoke result

On 2026-12-19, a one-request live smoke test used the current free-model
candidate `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.

- The request used a fictional JSON-only prompt and no personal data.
- Cloudflare routed the request to the JSON variant
  `@cf/meta/llama-3.3-70b-json`.
- The response was schema-valid and bounded.
- Usage was 52 prompt tokens, 11 completion tokens, and 3.639 Neurons.
- The raw response returned a structured `response` object. The provider
  adapter now accepts either a JSON string or a structured response object.

This verifies live free-model availability and accounting. It does not yet
verify a live binding through the vinext development server or the Finnish/
English evaluation set.

## 15-ad evaluation result

The 15 fictional Finnish/English advertisements were run through the current
free model with strict JSON schema enforcement and deterministic sampling.

- Provider failures: 0
- Evidence validity: 100% after exact quote-to-line resolution
- Model line-reference corrections: 0 in the final run
- Must-have F1: 92.7%
- Nice-to-have F1: 100%
- Gate outcome accuracy: 86.7%
- Total usage: 867.6 Neurons

The evidence-validity target is now met. The gate outcome accuracy is
diagnostic; code-owned gate behavior will be verified separately.

Human naturalness review:

- Finnish: 5/5
- English: 5/5

The review covered the model-produced title, location, requirement, and
nice-to-have fields in the 15 fictional fixtures.

## Go/no-go conditions

Proceed to live provider proof only when all of the following are true:

- Cloudflare account remains on the Free plan with no payment method.
- `vinext` check reports no blocking incompatibility.
- `vinext` production build passes.
- Existing lint, typecheck, tests, and Next.js build remain green.
- A free Workers AI model returns schema-valid output in a local contract test.
- The live smoke test uses only a free model and remains within the internal
  budget.
- The model passes the initial Finnish/English labelled evaluation set.

Stop and report options if any condition fails. Do not silently switch to a
paid Workers plan, paid model, Gemini paid tier, or another provider.

## Recommendation

Phase 0 feasibility is complete on Cloudflare Workers.

The no-card free plan, `vinext` compatibility, live AI binding, D1 database,
owner authentication, profile editor, and 15-ad model-quality evaluation are
verified. Proceed to the Phase 1 analysis pipeline.

## Current implementation status

- Workers AI live binding verified.
- D1 selected and remote schema verified.
- Google sign-in deployed and manually verified.
- Owner-scoped profile editor deployed and manually verified.
- Test Worker:
  `https://haenko.sebastian-lehto.workers.dev`
