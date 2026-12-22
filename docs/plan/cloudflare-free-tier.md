# Cloudflare Free-Tier Implementation Plan

- Status: COMPLETE (historical Phase 0 and foundation plan)
- Date: 2026-12-19
- Scope: Phase 0 feasibility proof and initial foundation deployment. Current
  product work is tracked in the other plans under `docs/plan/`.

## Objective

Validate that the application can use Cloudflare Workers AI and Cloudflare
Workers while remaining at €0, with no payment method and no paid model or
plan.

## Workstream 1: Free-plan and account verification

1. Create or use a Cloudflare account.
2. Confirm the account is on the Workers Free plan.
3. Confirm no payment method is attached.
4. Record account-plan and AI free-allocation evidence in an ADR.
5. Stop if the account requires a card or if the free plan cannot be selected.

Result on 2026-12-19:

- Owner confirmed the account is on Workers Free.
- Owner confirmed no payment method is attached.
- No live service was changed.

Acceptance:

- Free plan is active.
- No payment method is present.
- Workers AI free allocation is visible.
- No paid service is enabled.

## Workstream 2: Next.js compatibility proof

1. On the current `main` branch, run `npx vinext check`.
2. Review every blocking compatibility item.
3. If compatible, add `vinext` through its CLI without deleting the existing
   Next.js setup.
4. Preserve `npm run dev`, `npm run build`, lint, typecheck, tests, and CI.
5. Run a vinext production build.
6. Deploy to a `*.workers.dev` test Worker only after the free-plan check.

Cloudflare Pages is only the static-export path. Full-stack Next.js remains
on Workers with `vinext`.

Result on 2026-12-19:

- `npx vinext check` reported 93% compatible with no blocking issues.
- `cacheComponents` was the only partial item because its vinext support is
  experimental.
- `vinext init --platform=cloudflare` added the Worker configuration.
- The initializer's CSS Modules patch failed with `extractICSS is not a
  function`; the patch was removed because native Vite CSS Modules support
  handled the current app.
- `npm run check` and `npm run build:vinext` pass from a clean generated-state
  checkout.
- `npm audit --omit=dev` reports zero vulnerabilities after a scoped
  `fflate` override.

Acceptance:

- Existing Next.js behavior remains intact.
- `npx vinext check` has no blocking result.
- `npm run check` passes.
- vinext production build passes.
- Test deployment uses the Workers Free plan.

## Workstream 3: Workers AI provider adapter

1. Add a narrow server-only provider interface.
2. Keep provider-specific code outside framework-independent domain logic.
3. Permit only explicitly allowlisted free models.
4. Reject any paid model or paid plan configuration.
5. Add a server-side internal Neuron budget below 10,000/day.
6. Add fail-visible quota and provider error behavior.
7. Add fake-provider tests for deterministic automated tests.

Acceptance:

- No provider credentials are exposed to the browser.
- Paid model IDs are rejected.
- Fake provider tests cover success, malformed output, timeout, and quota
  exhaustion.
- Application-level budget cannot be bypassed by concurrent requests.

## Workstream 4: Live smoke test and evaluation

1. Run one live request with a free model and no paid plan.
2. Verify the request is schema-valid and the provider response is bounded.
3. Record free-allocation consumption.
4. Run the initial 15 labelled Finnish/English advertisements.
5. Measure extraction, evidence validity, verdict, and Finnish/English quality.
6. Store no real personal profile, ad, prompt, or response.

Live smoke result on 2026-12-19:

- The Cloudflare account was authenticated.
- One request used
  `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
- The request used a fictional JSON-only prompt and no personal data.
- Cloudflare routed the request to
  `@cf/meta/llama-3.3-70b-json`.
- The response was schema-valid and bounded.
- Usage was 52 prompt tokens, 11 completion tokens, and 3.639 Neurons.
- The provider adapter now accepts either a JSON string or structured response
  object.

The live binding through the vinext development server remains a separate
verification item. The direct REST smoke test proves account/model availability
and free-tier accounting, not the binding wiring.

15-ad live evaluation result on 2026-12-19:

- Sample size: 15 fictional Finnish/English advertisements.
- Provider failures: 0.
- Evidence validity: 100% after exact quote-to-line resolution.
- Model line-reference corrections: 0 in the final run.
- Must-have F1: 92.7%.
- Nice-to-have F1: 100%.
- Gate outcome accuracy: 86.7%.
- Total live usage: 867.6 Neurons.
- No personal profile data or real advertisements were used.

The evidence-validity target is now met. The model also did not meet the
explicit hard-reject gate target in this sample.

Human naturalness review:

- Finnish: 5/5
- English: 5/5

Acceptance:

- Live smoke test uses only a free model.
- 100% of extracted quotations and line references are valid.
- No provider failure is converted into a verdict.
- Model quality is reported with counts and sample size.
- No personal data is sent to the provider.

## Workstream 5: Database decision

1. Verify Cloudflare D1 free-tier access from a Cloudflare Worker.
2. Apply the repository migrations to the remote database.
3. Verify the live binding reads the migrated schema.
4. Record the database decision in an ADR.

Result on 2026-12-19:

- Cloudflare D1 was selected.
- A `haenko` database was created in EU jurisdiction without a payment method.
- `0001_ai_usage_quota.sql` applied successfully.
- `0002_app_schema.sql` applied successfully.
- A live `cf dev` Worker binding returned the `ai_neuron_quota` table.
- A direct remote D1 query returned `users`, `profile_facts`, `preferences`,
  `eligibility_gates`, and `usage_ledger`.
- Neon Free was not selected because D1 is already integrated with the
  selected Worker platform.

Acceptance:

- Selected database remains free for expected usage.
- No card is required.
- Owner scoping and migrations are testable.
- No raw ad or letter content is persisted.

## Workstream 6: CI and deployment

1. Add CI for npm install, lint, typecheck, tests, vinext build, and deploy
   preview.
2. Use short-lived Cloudflare credentials or API tokens in CI.
3. Deploy only to a test Worker on the Free plan.
4. Add rollback instructions and a kill switch.
5. Add a health endpoint that exposes no secrets or personal content.

Acceptance:

- CI passes from a clean checkout.
- No secrets are committed.
- Free-plan status is visible in deployment documentation.
- Rollback is documented and tested.

Current CI implementation:

- `npm ci`
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`
- `npm run build:vinext`

## Completion record

Completed on 2026-12-19:

- Live `vinext` AI binding verified.
- Cloudflare D1 selected and created in EU jurisdiction.
- D1 migrations `0001` through `0003` applied.
- Owner-only Google sign-in deployed and manually verified.
- Owner-scoped profile facts, seed data, create/edit/delete API, and profile UI
  deployed and manually verified.
- Test Worker deployed at
  `https://haenko.sebastian-lehto.workers.dev`.

The job-ad intake, extraction, gates, matching, scoring, ATS keyword
recommendations, profile editor, and cover-letter pipeline have since been
implemented. Their current code and product follow-up plans supersede the
remaining-work list from this original plan.

## Exit criteria

The Cloudflare free-tier path is accepted only when:

- no payment method is required;
- no paid plan or paid model is enabled;
- vinext compatibility is proven;
- the free model passes the initial quality/evidence evaluation;
- database integration is selected and remains free;
- CI and a test deployment pass.

If any gate fails, stop and present alternatives. Do not silently enable
paid billing or substitute another provider.
