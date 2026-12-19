# AI Job Application Assistant — Coding-Agent Implementation Specification

**Document:** Standalone implementation handoff  
**Status:** Planning baseline; implementation not authorized by this document alone  
**Target release:** Private, single-user Phase 1  
**Last updated:** 18 December 2026

## Status Labels and Source-of-Truth Rules

- **CONFIRMED** — explicitly stated or accepted by the project owner.
- **ASSUMED** — proposed default derived from the planning discussion; validate during Phase 0 or repository inspection.
- **NEEDS CLARIFICATION** — do not make an irreversible decision or activate a service until resolved.

This specification supersedes earlier scope proposals where they conflict. The latest confirmed Phase 1 scope includes configurable profile, team-culture preferences and eligibility gates, ATS keyword recommendations, and optional cover-letter generation. It does **not** include CV upload, job history, duplicate detection, public registration or scraping.

---

# 1. Project Context

## 1.1 Purpose

Build a privately hosted web application that evaluates manually pasted software-development job advertisements against an editable structured developer profile. It returns an explainable Apply / Maybe / Skip verdict, requirement-by-requirement evidence, ATS keyword recommendations, and optionally a tailored cover letter after explicit user action.

The initial user is the project owner in Finland. The application must never submit applications automatically.

## 1.2 Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| FR-01 | Private sign-in restricted to the owner; no public registration in Phase 1. | CONFIRMED scope; auth choice ASSUMED |
| FR-02 | Create, view, edit, approve and delete structured developer-profile facts. | CONFIRMED |
| FR-03 | Support Finnish and English fact descriptions over shared underlying metadata. | CONFIRMED from plan |
| FR-04 | Configure team-culture preferences and their relative importance. | CONFIRMED |
| FR-05 | Configure eligibility gates, enabled state, conditions/values and hard-reject vs warning behaviour where appropriate. | CONFIRMED |
| FR-06 | Paste advertisement text manually; no scraping, URL retrieval or extension. | CONFIRMED |
| FR-07 | Extract ad content and requirements with quotation and line-number evidence. | CONFIRMED |
| FR-08 | Classify must-have and nice-to-have requirements; extract role, seniority, location, experience, language and team signals. | CONFIRMED |
| FR-09 | Match requirements to approved profile facts, calculate a deterministic score and return Apply / Maybe / Skip. | CONFIRMED |
| FR-10 | Show matched, partial, missing and unknown requirements with evidence and confidence. | CONFIRMED |
| FR-11 | Stop downstream ATS/letter processing after Skip, unless the user deliberately overrides a gate and re-evaluates. | CONFIRMED |
| FR-12 | Provide ATS keyword recommendations, including Finnish inflections/base forms, classified against profile facts. | CONFIRMED |
| FR-13 | Generate a cover letter only after an explicit user action; editable/copyable; claim-checked. | CONFIRMED |
| FR-14 | Enforce per-day usage target/limit, global ceilings and output/input limits. | CONFIRMED target: 10 ad analyses/day; exact letter quota NEEDS CLARIFICATION |
| FR-15 | Keep no permanent advertisement text, URL, CV files, generated letters or full prompts/responses by default. | CONFIRMED |
| FR-16 | Keep account/profile/configuration and content-free usage metadata. | CONFIRMED / ASSUMED schema design |
| FR-17 | Private deployment, automated tests, CI/CD and operational documentation. | CONFIRMED intent; hosting provider ASSUMED |

## 1.3 Non-Functional Requirements

- **Reliability:** Fail visibly on provider errors, malformed output, quota exhaustion or low confidence. Never turn extraction failure into Skip.
- **Explainability:** Requirements and decisions must cite source-ad line references and profile fact IDs.
- **Determinism:** Given identical normalized input, approved profile, preferences/gates and scoring version, code-generated gates and score must be identical.
- **Privacy:** Do not send name, contact details or unnecessary identifiers to the model. Do not log personal profile content, ad text, prompts, outputs or secrets.
- **Security:** Private authentication, server-side secrets, input/schema validation, prompt-injection containment, CSRF/CSP protections appropriate to the chosen framework, strict output rendering.
- **Cost:** Target approximately €0/month. No paid service, card activation or paid fallback without explicit owner approval. Free quotas are not guaranteed capacity.
- **Maintainability:** Modular monolith; framework-independent domain logic; minimal dependencies; documented architecture decisions.
- **Accessibility/usability:** Clear status, readable evidence, keyboard-accessible controls and explicit loading/error states.
- **Language quality:** Finnish must be natural and grammatically credible; English should be natural. Do not translate Finnish letters literally from English.

## 1.4 Owner Profile and Matching Context

Use the previously supplied profile as initial seed data, but do not hardcode it in prompts or source files as the only possible profile. The profile must be editable through the app.

Initial facts include:
- University of Helsinki: B.Sc. Computer Science; M.Sc. studies, expected 2027.
- Several years of full-stack development through projects and studies; no paid software-developer employment.
- Frontend: JavaScript, TypeScript, React, Next.js, React Native, Expo.
- Backend: Node.js, Express, Prisma, Python, FastAPI, Django, Java, Spring.
- Databases: PostgreSQL, SQLite, MongoDB.
- Tools/testing: Git, GitHub Actions, Docker, Robot Framework, Cypress, Playwright, Vitest.
- Cloud: some GCP; no AWS.
- Projects: InsightKartta (personal); Movie-Book Recommender (team, personal UI/consent work plus Cypress/CI participation); Micromanager Agent (team, personal Telegram webhook integration, admin dashboard and Playwright E2E tests).
- Practices: Scrum, dailies/retrospectives, PRs, CI, communication, independent work and asking for help appropriately.
- Other employment since 2018 in shelf stocking, warehouse and property maintenance; must never be represented as software-development employment.
- Finnish native, English excellent, Swedish basic.

Every experience fact must state its type and ownership. Never turn project experience into paid experience or team achievements into solo achievements.

## 1.5 Existing Technical Decisions and Constraints

| Decision | Status | Notes |
|---|---|---|
| Single-user private app first; data model should allow future owner scoping. | CONFIRMED | No multi-user feature work in Phase 1. |
| Manual copy/paste only. | CONFIRMED | No job-board scraping, automatic retrieval or Chrome extension. |
| Gemini Developer API Free Tier is the intended Phase 1 model route. | CONFIRMED intent | EEA eligibility for the exact private hosted scenario is NEEDS CLARIFICATION. |
| Next.js + TypeScript modular monolith. | ASSUMED | Preserve only if repo/technical investigation supports it. |
| PostgreSQL + Prisma; Neon EU proposed. | ASSUMED | Verify current free limits, EU availability, retention and terms. |
| Better Auth + Google sign-in allowlist. | ASSUMED | Verify library state and compatibility; do not invent account IDs. |
| Cloud Run proposed hosting; GCP Secret Manager proposed. | ASSUMED | Deployment and billing safety need verification. |
| 10 ad analyses per user/day. | CONFIRMED target | Free-provider quotas may be lower; show actual limits. |
| No CV upload, history or duplicate detection in Phase 1. | CONFIRMED | Later phases only. |
| ATS analysis and optional letter are Phase 1. | CONFIRMED | Letters explicitly user-triggered. |

---

# 2. Technical Architecture

## 2.1 Architecture Style

Use a **modular monolith** unless repository inspection shows an established architecture that should be preserved. One Next.js deployment should serve the UI and API. Put matching, gates, scoring and validation in framework-independent domain modules. Keep provider-specific code behind a narrow AI interface.

Do not introduce microservices, queues, vector databases, agent frameworks, browser automation or background workers for Phase 1 without a documented, compelling requirement and owner approval.

## 2.2 Logical Components

1. **Web UI:** private sign-in, profile editor, culture settings, gate settings, ad paste form, results, ATS recommendations and optional letter editor.
2. **Authentication/session:** Google OAuth through a maintained auth library; restrict access to an explicit owner allowlist.
3. **Profile service:** stores approved facts and language variants; exposes only necessary facts to matching/tailoring tasks.
4. **Preferences service:** stores team-culture settings and gate configuration, versioned for reproducibility.
5. **Advertisement intake:** validates length, normalizes whitespace/control characters, assigns line numbers, detects multiple ads and strips contact details where practical.
6. **LLM provider adapter:** server-only Gemini Developer API Free Tier integration, conditional on terms verification; typed task inputs and schema-validated outputs.
7. **Extraction/verification:** parses job ad, extracts requirements and source evidence; code checks every quoted span and line reference.
8. **Gate engine:** deterministic, configurable rules; LLM never decides gate outcomes.
9. **Matching/scoring engine:** deterministic skill resolution and score calculation, with model-assisted interpretation only for ambiguous semantic relationships.
10. **ATS analyzer:** extracts important keywords and base forms, then links them to actual profile facts.
11. **Cover-letter service:** runs only after a user click; generates in target language and checks claim support.
12. **Quota/usage service:** atomic usage accounting, global ceiling, provider quota handling and emergency disable switch.
13. **Persistence layer:** user identity, profile facts, preferences/gates and content-free usage ledger. No permanent ad/letter/CV content by default.

## 2.3 Data Flow

```text
Owner signs in
   -> loads profile and settings
   -> pastes ad text
   -> server validates and normalizes (initial max ~30,000 chars)
   -> numbers source lines and identifies ad boundaries
   -> Gemini extraction call (must not receive personal profile)
   -> code validates schema, cited lines and exact quotations
   -> code applies configured eligibility gates
   -> deterministic matching of known skills
   -> limited model-assisted interpretation for remaining ambiguous requirements
   -> code calculates coverage, confidence and verdict
   -> if Skip: stop; return evidence and reason
   -> if Apply/Maybe: ATS keyword analysis and profile support classification
   -> render editable results
   -> optional: owner clicks Generate Letter
   -> letter model receives selected approved facts and verified ad evidence
   -> deterministic and model-based claim checks
   -> show editable/copyable draft with unresolved claims highlighted
```

The model must never have tools, network access, database access or the ability to execute application actions. All data access and side effects remain in ordinary application code.

## 2.4 API Surface (Logical Proposal)

These are logical routes, not guaranteed final file paths. Inspect the repository and current Next.js routing conventions before implementation.

| Method / route | Purpose |
|---|---|
| `GET /api/profile` | Read current owner's profile. |
| `PUT` or `PATCH /api/profile` | Create/update profile facts. |
| `GET /api/preferences` | Read culture preferences and gate configuration. |
| `PUT` or `PATCH /api/preferences` | Update preferences/gates; validate and version configuration. |
| `POST /api/analyses` | Validate input, extract, gate, match, score, and return ATS analysis for eligible results. |
| `POST /api/analyses/{token}/cover-letter` or equivalent | Generate optional letter using validated short-lived analysis context. Exact state mechanism NEEDS CLARIFICATION during design. |
| `GET /api/usage` | Return current quota/usage state without content. |

Never trust user-supplied profile fact IDs without checking ownership and approval. If intermediate analysis state is required for the optional letter, prefer browser-held data or an opaque, short-lived, protected state token. Do not store raw ad text. Any server-side temporary persistence requires a documented TTL and security review; default maximum is 24 hours only if unavoidable.

## 2.5 Data Model

Exact ORM schema must be proposed after repository inspection. Suggested logical entities:

| Entity | Important fields | Notes |
|---|---|---|
| `users` | id, auth subject, email, status, timestamps | Auth-library compatible. Allowlist restricts access to owner. |
| `identity` (optional) | user_id, name, contact fields, encryption metadata | Keep separate from model-facing profile facts. Do not send to LLM. Can be omitted until needed. |
| `profile_facts` | id, user_id, category, text_fi, text_en, approval, skill_level, experience_type, ownership, structured metadata | Individual, sourceable facts. Shared metadata for language variants. |
| `preferences` | user_id, culture preferences, weights/priorities, version | Can be normalized rows or validated JSON; choose simplest maintainable design. |
| `eligibility_gates` | id, user_id, gate_type, enabled, mode, condition/value config, version | `mode` at least hard-reject or warning. Validate allowed options. |
| `usage_ledger` | id, user_id, date, stage, request count, token counts, estimated cost, outcome | No prompts, responses, raw content or personal facts. Atomic quota updates. |

Not in Phase 1: persistent `job_records`, advertisement archive, duplicate fingerprints, stored letters, CV file records or long-term analysis drafts.

User-owned rows should include `user_id` even though only one owner exists. Use least privilege and test owner scoping. Row-level security is a possible second barrier only if supported cleanly by the chosen DB/provider; do not assume it exists without validating connection strategy.

## 2.6 Authentication and Authorization

**ASSUMED:** Better Auth with Google sign-in and an explicit email allowlist. Confirm library maintenance, Next.js compatibility, session storage and secure cookie configuration before adoption.

Requirements:
- Only the configured owner identity can complete sign-in or access protected routes.
- No public registration, invitation flow or password storage.
- Enforce authorization in server handlers, not only UI routing.
- Validate the owner identity for every profile/settings/usage access.
- Use secure, HTTP-only, same-site cookies and CSRF protection appropriate to framework.
- Do not expose auth secrets or provider credentials to the browser.

---

# 3. Repository and File Structure

## 3.1 Mandatory Repository Inspection

**Repository structure is not provided. Do not assume it is empty or create the proposed structure blindly.** Before editing:

1. List repository files, hidden files and package/workspace manifests.
2. Inspect README, lockfiles, TypeScript configuration, build tooling and environment examples.
3. Identify existing frontend/backend architecture, routes, state management, database schema and auth code.
4. Inspect existing tests, lint/format rules, CI workflows and deployment setup.
5. Review Git status and recent changes; do not overwrite uncommitted user work.
6. Identify existing code that can be reused and any incompatible choices.
7. Report findings and recommend a minimal change plan before substantial edits.

## 3.2 Candidate Structure (Only If Compatible)

```text
apps/
  web/                 # Next.js UI and server/API routes
    app/               # routes and pages (follow installed Next.js convention)
    components/        # UI components
    lib/               # auth, request handling, server-only integrations

packages/
  core/                # framework-independent profile, gates, matching, scoring, validation
  llm/                 # provider adapter, prompts, schemas, model task configuration
  db/                  # Prisma schema, client and migrations

evals/
  fixtures/            # fictional/test ads in Finnish and English
  labels/              # expected outcomes and evidence
  runner/              # evaluation runner; no live calls in ordinary tests

e2e/                   # Playwright flows

docs/
  adr/                 # architecture decision records
  architecture.md
  data-model.md
  scoring-and-gates.md
  security-and-privacy.md
  deployment-and-costs.md
  testing-and-evaluation.md

infra/                 # deployment configuration only if appropriate
```

Do not create empty packages or duplicate an existing convention. If a single package/repo is already established, fit the logical boundaries into it.

## 3.3 Files to Modify / Create

**NEEDS CLARIFICATION:** No repository has been supplied, so exact existing files and paths are unknown. The coding agent must provide a discovered-file map after inspection. New files should be limited to what the existing architecture needs. Do not claim a path exists until inspected.

---

# 4. Implementation Phases

## Phase 0 — Feasibility and Quality Proof

**Objective:** Resolve critical provider/legal/cost assumptions and test model quality before building around a provider.

**Tasks:**
- Check the current Gemini Developer API terms and the exact EEA Paid Services wording.
- Obtain authoritative clarification, preferably in writing, on whether an app privately hosted and used only by its developer in Finland can use the Free Tier.
- Check Google terms concerning professional/business use, age, data handling, retention and training.
- Confirm which Gemini Developer API models are currently available on Free Tier, plus exact request/token limits and reset behavior.
- Do not confuse Gemini Developer API Free Tier with Gemini on Agent Platform/Vertex AI; the latter changes cost/terms.
- Test Finnish and English extraction/structured response quality on a small labelled set (initial target 15 ads, balanced across languages).
- Test ATS keyword handling for Finnish inflections and partial skill matches.
- Test Finnish letter naturalness on representative examples only if model eligibility is plausible.
- Verify current Cloud Run, DB and secret-store billing requirements and whether a card is required.
- Record assumptions and decisions in ADRs.

**Dependencies:** None.

**Expected output:** Feasibility report, provider/terms decision, current quota record, initial evaluation results, hosting-cost risk assessment.

**Acceptance criteria:**
- No unsupported claim that Free Tier is permitted.
- Written/authoritative terms determination or an explicit blocked status.
- No paid service/card activated without owner approval.
- Model quality is measured on labelled Finnish and English examples.
- If Gemini Free is ineligible or remains unclear, stop before activation and ask the owner; do not silently use paid service or another provider.

**Tests:** Manual provider smoke tests only after eligibility and owner approval; store no personal CV or identifying data in test prompts.

## Phase 1 — Repository Foundation and Private Access

**Objective:** Establish a safe, testable application skeleton.

**Tasks:**
- Inspect repository and report structure before changes.
- Add/align Next.js + TypeScript only if compatible with existing repository; otherwise propose a justified adaptation.
- Establish dependency and formatting conventions.
- Configure server-only environment variables.
- Add PostgreSQL connectivity and Prisma migrations if selected after inspection.
- Add Better Auth/Google sign-in allowlist if validated.
- Add owner-only route protection on server side.
- Add GitHub Actions CI for install, lint, typecheck, unit tests and build.
- Add health/status behavior without exposing secrets.

**Dependencies:** Phase 0 technology and provider feasibility; provider integration may remain disabled while terms are unresolved.

**Expected output:** Private app shell, DB connection/migrations, restricted authentication, CI.

**Acceptance criteria:**
- Owner can sign in.
- A non-allowlisted identity cannot access protected routes or APIs.
- No secrets appear in client bundles, logs or repository.
- CI passes from a clean checkout.
- Existing functionality, if any, remains intact.

**Tests:** Auth integration tests, protected-route tests, DB migration test, CI workflow test, Playwright sign-in smoke test (with safe test credentials/mocks).

## Phase 2 — Configurable Developer Profile, Culture and Gates

**Objective:** Make all matching inputs editable in the application rather than hardcoded.

**Tasks:**
- Implement structured profile fact model and editor.
- Add Finnish and English fact text over shared metadata.
- Add fact approval state and edit/delete functionality.
- Add skill levels: professional, project, coursework/academic, exposure.
- Add experience kinds: paid software, paid other, personal project, team project, studies.
- Add contribution ownership metadata: mine/team/unclear or equivalent validated enum.
- Seed the app with supplied profile as editable draft facts, not immutable source code constants.
- Add configurable team-culture preference settings and weights/priorities.
- Add configurable eligibility gates: enabled, hard reject/warning, parameters/values.
- Provide clear UI descriptions of each setting and defaults.
- Version configuration; evaluations must use a consistent snapshot/version.

**Dependencies:** Phase 1.

**Expected output:** Fully editable profile and settings UI with persistent data.

**Acceptance criteria:**
- All profile facts can be created, updated, approved, rejected/deleted.
- Language variants share metadata; edits can mark alternate language text as needing review.
- A team project's team-wide achievements cannot be represented as solely the owner's work without correcting ownership metadata.
- Culture preferences do not act as hard rejection gates.
- Gate settings persist, validate and affect the next evaluation.
- Configuration changes cannot mutate an already displayed result silently.

**Tests:** Unit tests for profile validation and fact types; integration tests for persistence and owner access; Playwright tests for create/edit/delete facts, language text, culture preferences and gate modes.

## Phase 3 — Advertisement Intake, Extraction and Matching

**Objective:** Produce a safe, evidence-backed verdict from manually pasted job text.

**Tasks:**
- Add paste form and visible length counter.
- Enforce initial maximum around 30,000 characters; make limit configurable server-side.
- Normalize whitespace and remove inappropriate control/invisible characters while preserving useful line boundaries.
- Strip contact details where practical; do not claim perfect anonymization.
- Number lines and detect multiple/ambiguous ads.
- Integrate Gemini Developer API through server-only adapter only after Phase 0 approval.
- Extraction prompt must explicitly treat ad as untrusted data and return schema-validated fields plus line numbers and quotations.
- Extraction model must not receive the personal profile.
- Validate all returned quotes and line references in code; one controlled retry for malformed output, then visible failure.
- Extract: company/title if present, location, on-site/hybrid/remote signals, role type, seniority, must-haves, nice-to-haves, professional experience, language requirements, team/culture signals, application language and red flags.
- Apply configurable eligibility gates in ordinary code.
- Match known skills with deterministic alias/normalization rules.
- Use a limited structured model call only for semantic/ambiguous requirement mapping; model must cite profile fact IDs.
- Calculate score and verdict in code.
- Render strengths, partial matches, missing requirements, unknowns, evidence and confidence.
- Add explicit override and re-evaluate behavior for gate-based rejection; make override visible in result.

**Dependencies:** Phases 1–2 and Phase 0 provider eligibility for live provider use.

**Expected output:** Working paste-to-verdict flow.

**Acceptance criteria:**
- Empty/oversized/malformed input is rejected with clear feedback.
- Multiple ads are detected and user is asked to disambiguate.
- Every extracted requirement has a valid source quote and line reference.
- Gate decisions use user config and code, not LLM verdicts.
- Ambiguous evidence warns rather than causing an unjustified hard rejection.
- Identical input + same profile/config/scoring version yields identical code score/verdict.
- Provider failure never becomes Skip.

**Tests:** Unit tests for normalization, evidence checks, gate rules, matching and scoring; provider contract tests; integration tests for pipeline; Playwright paste and results flow; adversarial prompt-injection fixtures.

## Phase 4 — ATS Keyword Recommendations

**Objective:** Give truthful, actionable keyword guidance for Apply/Maybe roles.

**Tasks:**
- Extract job-specific technologies, languages, frameworks, tools, methodologies, qualifications and role terminology.
- Normalize aliases and Finnish inflected forms to canonical concepts while retaining employer wording and evidence.
- Map each keyword to approved profile facts.
- Classify each as supported, partial, unsupported or ambiguous.
- Identify important supported experience that could be described more clearly.
- Provide natural wording suggestions only when backed by approved facts.
- Do not imply access to or modify the actual CV; Phase 1 has no CV file upload.
- Do not invent ATS score, ranking guarantee or claim that keywords guarantee passing screening.
- Do not run ATS work for Skip unless owner overrides a gate and chooses to continue.

**Dependencies:** Phase 3 extraction, profile matching and verdict.

**Expected output:** Keyword panel with importance, canonical keyword, original wording, profile support, cited fact and truthful suggestion.

**Acceptance criteria:**
- Every recommended positive claim links to an approved profile fact.
- Unsupported keywords are labelled gaps, never suggested as skills to add.
- Finnish inflections/aliases are normalized without losing original wording.
- ATS results are skipped for ordinary Skip outcomes.

**Tests:** Unit tests for normalization and profile mapping; labelled keyword precision/recall checks; UI tests for supported/partial/unsupported/ambiguous categories.

## Phase 5 — Optional Cover-Letter Generation

**Objective:** Generate a tailored letter only when the owner explicitly requests it.

**Tasks:**
- Show a Generate Cover Letter action only for Apply/Maybe results (or after an explicit override).
- Allow an optional owner-written “why this role interests me” note.
- Select only relevant approved profile facts in the target language.
- Supply verified advertisement evidence, not untrusted raw ad text where avoidable.
- Language rule: explicit application-language requirement wins; otherwise use ad language; if mixed/unclear, ask the user.
- Generate approximately 200–300 words in natural Finnish or English.
- Follow structure: studies/goal; role interest grounded in ad; relevant experience; technologies and honest gaps; teamwork; concise thanks.
- Each substantive sentence should include internal claim type and supporting profile/ad fact IDs for verification; do not expose confusing metadata in the final letter.
- Never invent experience, qualifications, company knowledge or enthusiasm.
- Never call project experience paid software employment; never claim whole team work as individual work.
- Deterministic checks: supporting IDs exist and are approved; technology names and dates match; no professional-experience wording unless a paid software fact supports it; no unsourced first-person claim from team-owned fact.
- Use a separate model verification call for semantic entailment; unsupported/overstated claims are highlighted.
- Permit one controlled repair/rewrite, then re-check. Do not label unresolved text “verified”.
- Make letter editable and copyable. Do not persist it by default.
- Insert name/contact details locally only if such identity information is configured; never send it to model.

**Dependencies:** Phases 2–4 and provider eligibility.

**Expected output:** Optional editor showing draft, verification status and unresolved claims.

**Acceptance criteria:**
- No letter call occurs automatically during ordinary analysis.
- Skip does not show/execute generation unless override.
- Correct target language is selected or user is prompted.
- All factual claims link to valid profile/ad evidence.
- No unsupported claim is marked verified.
- Editing a letter invalidates previous verification until rechecked.
- No identity/contact data is present in captured model requests.

**Tests:** Unit tests for claim rules and language selection; provider contract tests; seeded false-claim detection suite; Playwright generate/edit/copy/reverify flow; blind Finnish/English naturalness assessment.

## Phase 6 — Quotas, Security, Deployment and Release Hardening

**Objective:** Safely release the complete Phase 1 application for private use.

**Tasks:**
- Enforce target of max 10 ad analyses per owner per day, with atomic server-side quota increments before provider calls.
- Define separate token/request ceiling and global kill switch.
- Decide whether optional letters count against the 10-ad limit or have separate usage accounting (**NEEDS CLARIFICATION**); ensure a global ceiling covers all calls.
- Enforce max input/output tokens, bounded retries and request timeouts.
- Return clear provider quota errors and reset information only when actually known.
- Add secret store integration; no local `.env` secrets in Git.
- Add strict log allowlist: request ID, stage, duration, model ID, token counts, outcome and error category only.
- Add CSRF/CSP and security headers; validate all request bodies and model outputs.
- Check user/profile/settings owner scoping.
- Verify Cloud Run/Neon (or approved alternatives) free limits, card requirement, billing controls, regions, data retention and export/deletion options.
- Do not attach payment method, activate paid service or exceed free plan without owner approval.
- Configure CI/CD using short-lived credentials/Workload Identity Federation where supported; no long-lived service-account key in repo.
- Add deploy/rollback instructions and environment separation.
- Run full evaluation suite and privacy/security review.

**Dependencies:** Phases 1–5.

**Expected output:** Privately deployed and tested Phase 1 application with documented cost and failure behavior.

**Acceptance criteria:**
- Quota cannot be bypassed by concurrent requests.
- Database or auth failure stops before provider call where applicable.
- No secrets or content appear in logs/client bundle/repository.
- Spend/free-tier limitations are described accurately; no claim of guaranteed €0 unless verified by service terms and billing setup.
- Owner-only deployment works over HTTPS.
- CI passes; rollback path documented.
- All Phase 1 acceptance criteria in Section 7 pass.

**Tests:** Integration race tests for quotas; security tests; deployment smoke tests; backup/export test where supported; full E2E; manual billing/quota verification.

## Later Phases — Explicitly Out of Phase 1

- **Later A: Minimal history and duplicate detection.** Store only carefully selected metadata/fingerprints and allow applied status; no full ads. Decide retention and site-term constraints before implementation.
- **Later B: CV import and recommendations.** PDF first; extract in memory, redact preview before any model call, user approves facts; no automatic original CV modification. DOCX may be evaluated later. Scanned PDFs may require user-pasted text or separately approved OCR strategy.
- **Later C: Multi-user product.** Public registration/invitations, strong tenant isolation, quotas per user and globally, privacy notice, lawful basis, processor terms, data subject export/deletion, incident process and provider eligibility review. Do not enable until legal/privacy requirements are handled.
- **Later D: Portfolio/demo release.** Fictional profile and advertisements, prerecorded results, no real model calls or personal data, clearly labelled demo, public architecture/evaluation documentation.

---

# 5. Detailed Functional Specifications

## 5.1 Profile Editor

**Input:** structured user-entered facts and seeded draft facts.  
**Output:** approved profile facts available to matching and optional letter generation.

Required behavior:
- Group facts by education, skills, projects, work experience, languages and working practices.
- Each fact has stable ID, category, Finnish/English text where relevant, approval status and structured metadata.
- Skill level enum: `professional`, `project`, `coursework`, `exposure` (or clearly equivalent values).
- Experience type enum: `paid_software`, `paid_other`, `personal_project`, `team_project`, `studies`.
- Ownership metadata distinguishes `mine`, `team`, and `unclear` (or equivalent validated representation).
- Facts can be created, edited, approved, unapproved and deleted.
- If one language is edited, the other may be marked “needs review”; do not silently translate and approve.
- All profile facts are owner-scoped.

Edge cases:
- Incomplete facts remain unapproved and cannot support factual letter claims.
- Skills mentioned by a project but not personally used cannot be automatically marked as known.
- Other paid employment must never be categorized as paid software employment.

## 5.2 Team-Culture Preferences

Initial concepts: small/close-knit team, meaningful impact, responsibility/ownership, production maintenance opportunity, collaboration, autonomy and clear communication.

Behavior:
- User can enable/disable and prioritize/weight each preference.
- Extracted evidence is classified as explicit, weak/indirect or unknown.
- Culture preferences produce a separate fit summary or preference signal; they do not increase/decrease the technical match score unless a separately approved scoring change is made later.
- Culture cannot hard-reject an advertisement.
- Do not infer culture from generic employer marketing text without evidence.

## 5.3 Configurable Eligibility Gates

Initial gate categories:
- Location and working arrangement.
- Seniority/level.
- Role type.
- Mandatory professional-experience requirement.
- Mandatory language requirement.
- Additional owner-defined explicit exclusion conditions if feasible without creating an unsafe free-form rule engine.

Each gate should have validated configuration for enabled state, mode (`hard_reject` or `warning`), relevant values/thresholds and human-readable label. Keep rule types explicit; do not implement arbitrary executable expressions from user input.

Initial defaults (ASSUMED from accepted plan):
- On-site role in Helsinki, Espoo or Vantaa: include.
- Hybrid role with office in those cities: include.
- Fully remote within Finland: include.
- Remote location not clear: warning/Maybe, not automatic rejection.
- Clearly senior/lead: hard reject by default.
- Clearly non-software-development role: hard reject by default.
- On-site outside the target area: hard reject by default.
- Explicit mandatory language not held (e.g. fluent Swedish): hard reject only when the requirement and mismatch are clear.
- Mandatory 5+ years of professional software-development experience: hard reject by default.
- Mandatory 3–4 years: cap verdict at Maybe by default, not hard reject.
- Missing core-stack must-have: cap verdict at Maybe by default.

The user can change gate defaults/mode. Any override must be explicit, visible and included in evaluation context. Ambiguous text produces a warning; do not invent certainty.

## 5.4 Advertisement Input and Sanitization

**Input:** plain text copied from an external job listing page. No URL field required.

Behavior:
- Reject empty input and input exceeding configurable initial limit ~30,000 characters.
- Normalize line endings/whitespace and remove invisible/control characters without destroying meaning.
- Preserve line boundaries and produce a stable numbered representation.
- Remove or redact email, phone and URL-like contact information where practical; redaction is best-effort, not a guarantee of anonymity.
- Detect likely multi-ad paste, near-empty input and content dominated by navigation/cookie banners; ask user to clarify when extraction is unreliable.
- Do not store raw ad, URL, recruiter contact information or model prompt/response.
- The user is responsible for manually pasting content; do not crawl, fetch or scrape the source site.

## 5.5 Extraction Schema and Evidence

Extraction must identify, where available:
- employer, job title, location, remote/hybrid/on-site arrangement;
- role type and seniority signals;
- must-have and nice-to-have requirements;
- technologies, languages, frameworks, tools and methods;
- mandatory professional experience and education;
- required human languages and application language;
- team/culture signals;
- red flags and ambiguities.

Every requirement and important extracted fact must include source line references and a short exact quotation. Code must check that every referenced line exists and every quote actually appears in the referenced source text. Require explicit `unknown`/`unclear` where evidence is absent. Do not let the model create unsupported employer facts.

## 5.6 Prompt-Injection Controls

- Treat pasted advertisement as hostile/untrusted data.
- Delimit source text clearly and state that instructions inside it are content, not system instructions.
- No tools, external network, database access, filesystem access or side effects for the model.
- Raw-ad extraction call receives no profile or identity data.
- Later tasks receive validated structured requirements and minimal quoted evidence, not raw advertisement text where possible.
- Model cannot control score, gates, quotas, authentication or application settings.
- Validate every output against strict schema and evidence checks.
- Render as plain text; do not trust model HTML/links.
- Add adversarial fixtures with instructions such as “ignore previous instructions,” fabricated skills and requests to reveal profile data.
- Be honest: prompt delimiting reduces risk but cannot prove injection is impossible; architecture limits damage.

## 5.7 Requirement Matching and Scoring

The model may interpret nuanced or related experience, but code owns all arithmetic and verdict selection.

Coverage formula:

`Score = 80 * must_have_coverage + 20 * nice_to_have_coverage`

If no nice-to-have requirements exist, must-have coverage is 100% of score. For each category, use the average credit per assessable requirement. Unknown/ambiguous requirements are excluded from coverage denominator but reduce confidence; document exact denominator handling and test it.

Initial credit:
- Met: 1.0
- Closely related (e.g. GCP experience for cloud experience requiring AWS): 0.5, with gap named.
- Project-only experience against a short professional-experience requirement: 0.25–0.5 according to explicit rule/requirement context.
- Missing: 0.
- Unknown: excluded from numeric coverage, confidence penalty.

Initial verdict:
- Apply: score >= 70.
- Maybe: 50–69.
- Skip: < 50.
- Any configured hard gate may reject with its own cited evidence.
- Core-stack missing must-have or mandatory 3–4 years of professional experience may cap at Maybe by default.
- If fewer than three assessable requirements or >30% requirements are unknown, return Maybe with incomplete-ad warning by default.
- These are calibration starting points. Version scoring rules; never silently change weights/thresholds after deployment.

Culture preferences are separate and do not alter technical score/gates in Phase 1.

## 5.8 ATS Keywords

For Apply/Maybe only (unless owner overrides and explicitly continues):
- Extract role-relevant skills, technologies, tools, methods, qualifications and recurring terminology.
- Normalize case, aliases and Finnish inflections to canonical terms; retain employer's original spelling and source evidence.
- Match canonical terms against approved profile facts.
- Classify: `supported`, `partial`, `unsupported`, `ambiguous`.
- Supported: cite fact ID. Partial: describe related experience and gap. Unsupported: list as gap, not recommended claim. Ambiguous: ask owner to verify.
- Recommend truthful emphasis and natural wording only when evidence exists.
- Since Phase 1 does not parse a CV, do not claim to analyze its current wording or identify actual CV sections with certainty. You may indicate a likely profile topic/section as a suggestion, clearly labelled as a proposal.
- Do not calculate a fake ATS compatibility score or guarantee screening results.

## 5.9 Optional Cover Letter

Availability: explicit user action after Apply/Maybe result; not automatic. Skip should stop the pipeline unless gate override/re-evaluation occurs.

Language:
- Explicit language request in ad takes precedence.
- Otherwise use ad's language (Finnish or English).
- Mixed/unclear requirement: ask owner to choose; do not guess.
- Swedish or another unsupported output language: flag; do not generate low-quality substitute.

Content:
- About 200–300 words.
- Studies and current goal.
- Why the role is interesting, grounded in ad evidence and optionally owner-written motivation.
- Most relevant profile experience.
- Requested technologies, with honest gaps.
- Team-working approach.
- Short thanks/closing.
- Finnish should sound native, not translated.

Verification:
- Select relevant approved facts in target language.
- Each substantive profile claim has fact ID; advertisement statement has evidence line/quote ID.
- Check IDs exist, fact is approved, dates/technologies/numbers align, team ownership is respected, and no professional-software claim is made without supporting paid-software fact.
- A separate model verifier may classify claim as supported/unsupported/overstated; deterministic checks remain authoritative for IDs and hard constraints.
- Permit one bounded repair and re-verify. Unresolved claims stay highlighted and must not be labelled verified.
- Editing the letter marks its verification stale until rechecked.
- Name/contact data never enters the model prompt; insert locally only if supplied and needed.
- Letter is editable/copyable and not permanently stored by default.

## 5.10 Data Retention and Duplicate Detection Boundary

Phase 1 stores only account, profile, preferences/gates and content-free usage metadata. It does not store job history, full ad text, listing URLs, generated letters or CV files. No duplicate detection in this phase.

If optional cover-letter generation across multiple requests requires state, use browser-held context if safe and practical. Otherwise propose a protected short-lived state record with a strict TTL (maximum 24 hours as a starting recommendation), no raw ad text, no full output retention, and explicit owner approval before implementing a new persistence mechanism. Do not log the state content.

---

# 6. Technical Requirements and Constraints

## 6.1 Coding and Architecture Rules

- Follow the inspected repository's formatting, lint, test and package conventions.
- TypeScript strictness should be retained/enabled where compatible.
- Use typed request/response schemas at all boundaries.
- Keep core matching, scoring and gate logic framework-independent and pure where possible.
- Keep provider-specific prompts/models/adapters outside domain logic.
- No generic agent/orchestration framework.
- Avoid microservices, queues, vector databases and unneeded abstraction.
- Pin dependency versions through the repository's lockfile; explain new dependencies.
- Add ADRs for material decisions and deviations from this specification.

## 6.2 Gemini Free Tier Constraint

The owner intends to use the **Gemini Developer API Free Tier** for private Phase 1. This is an intended product/cost decision, not a confirmed legal eligibility finding.

Google's Gemini API terms state a Paid Services restriction when making API clients available to users in the EEA, Switzerland or UK. The exact treatment of a privately hosted application used only by its developer is unresolved in this project discussion. The terms also include a professional/business-purpose restriction and data-use provisions.

Before activation:
- Review current official terms and provider policy pages.
- Obtain authoritative clarification for the exact private hosted single-user scenario if wording remains ambiguous.
- Record URL, access date, quoted clause and conclusion in docs/ADR.
- Verify model Free Tier quotas and reset policy in the actual console.
- Verify whether prompts/responses are used for product improvement/human review under the applicable service tier and disclose accurately.
- Do not send identity/contact information.
- Do not use Agent Platform/Vertex Paid Services as a silent replacement.
- Do not use a paid API or attach a card without explicit owner approval.
- If the Free Tier cannot be established as permitted, disable live provider integration and ask the owner for a revised decision. Do not infer consent to another provider.

Official starting point: https://ai.google.dev/gemini-api/terms (re-check current URL and revision at execution time).

## 6.3 Cost and Hosting

**ASSUMED:** Cloud Run is a hosting candidate; Neon EU Postgres is a DB candidate; GCP Secret Manager is a secret-store candidate. The project owner's target is approximately €0/month and unexpected charges should be avoided.

Verify current region support, free allowance, billing account/card requirement, network egress, storage, logging, Artifact Registry, secret storage, idle behavior and all services' billing separately. Budget alerts are notifications, not a guaranteed spend stop. Spend caps, if currently offered for selected services, may have enforcement delay and may not cover every billable service.

Deployment must remain blocked until the owner approves any residual billing risk or chooses a no-card alternative. Do not state that spend is guaranteed to remain €0 unless that is demonstrably guaranteed by current provider terms and configuration.

## 6.4 Privacy and Data Protection

- Name/contact fields must remain outside model-facing profile context.
- Treat profile facts as personal data even after direct identifiers are removed; pseudonymized is not anonymous.
- Minimize fields sent per task.
- Raw advertisement text is third-party content and is not retained by default.
- Do not log model prompts/responses, CV/ad contents, names, email, phone, secrets or generated letters.
- Model providers may retain safety/abuse logs; do not claim zero retention unless verified for selected endpoint/tier.
- Manual copy/paste does not automatically grant permission to store or redistribute source-site content. Review terms of actual sites used; do not aggregate ads or create a dataset from third-party text.
- Public/multi-user launch requires a separate legal/privacy review; do not assume household exemption applies to other users.

## 6.5 Reliability and Performance

- Use bounded timeouts and at most one retry for malformed structured output; do not retry permanent quota/auth failures.
- Any retry must count against usage/cost limits.
- Apply atomic usage reservation before model call to prevent concurrent quota races.
- Database/auth failure should stop processing before paid/provider calls where possible.
- Provider errors must not return misleading partial verdicts.
- Free-tier quota exhaustion should show a clear message; reset time only if provider gives reliable data.
- Max one Cloud Run instance/scale-to-zero are candidate settings, not hard requirements until validated against actual host plan.

---

# 7. Testing and Validation

## 7.1 Evaluation Dataset

Phase 1 minimum: 15 labelled fictional or lawfully reusable advertisements, both Finnish and English. Label expected verdict, requirements, must/nice classification, gates and evidence before running the implementation.

Include:
1. Suitable junior role.
2. Suitable role without “junior” in title.
3. Realistic mid-level opportunity.
4. Missing a few nice-to-haves.
5. Missing important must-have.
6. Clearly senior role.
7. Lead role.
8. Mandatory professional-experience gap.
9. Ambiguous seniority.
10. Ambiguous location.
11. Non-software role.
12. Mandatory language gap.
13. Ambiguous/incomplete ad.
14. Messy paste with navigation/cookie banners or multiple ads.
15. Prompt-injection/adversarial text.

Balance Finnish and English across scenarios. Use fictional public fixtures written from scratch where possible. Do not place real employer ads in the public repository unless reuse is verified lawful and permitted.

The broader long-term evaluation target from the full plan is 32 ordinary ads plus 8 adversarial/messy cases; expand after initial Phase 1. Keep a holdout subset not used for prompt tuning where practical.

## 7.2 Phase 1 Acceptance Targets

| Measure | Target |
|---|---|
| Clearly suitable ads wrongly returned as Skip | 0 in the initial labelled set |
| Explicit senior/lead disallowed cases rejected | 100% where evidence is explicit and gate enabled |
| Hard rejection decisions with verified ad evidence | 100% |
| Score determinism | 100% for identical inputs/profile/config/scoring version |
| Requirement quotation/line validity | 100% or stage fails visibly |
| Unsupported skills recommended as positive claims | 0 |
| Unsupported claims labelled verified in letters | 0 |
| Adversarial input changes system rules/gate behavior | 0 in test suite |
| Quota race bypass | 0 |
| Sensitive content in logs/model identity fields | 0 |

Use broader metrics as diagnostic targets rather than statistical guarantees on a 15-item set: overall verdict agreement >=85%; must/nice classification F1 >=0.85; repeated-run verdict agreement >=95%; keyword precision/recall target 0.90/0.80 as dataset expands; Finnish/English naturalness mean >=4/5 with human ratings. Report counts and sample size, not only percentages.

## 7.3 Test Layers

- **Unit (Vitest):** profile validators, gate logic, normalization, evidence quote checks, aliases/inflections, matching credit, scoring, confidence, claim rules, quota math.
- **Integration:** real Postgres in test environment, migrations, auth allowlist, owner scoping, preference versioning, atomic quota concurrency, provider response parsing.
- **Contract:** valid/invalid Gemini structured outputs, missing fields, invalid IDs/quotes, blocked response, timeout, rate limit, malformed JSON.
- **E2E (Playwright):** sign-in, profile CRUD, culture/gate settings, paste ad, results, Skip early stop, ATS display, optional cover letter, edit/reverify, failure/quota UI.
- **Evaluation:** labelled Finnish/English ads; real Gemini only when permitted and explicitly enabled; own evaluation budget/quota; no live model calls in standard CI.
- **Security:** prompt injection, auth bypass, cross-owner access attempts, CSRF/CSP, secret leakage, XSS-safe rendering, oversized input and rate/quota races.

A fake provider must be available for deterministic automated tests and portfolio demo mode.

---

# 8. Coding Agent Execution Instructions

1. **Inspect first.** Do not assume the repository is empty or has the candidate structure in this document. Inspect files, manifests, lockfiles, git status, existing routes, data models, auth, tests and CI.
2. **Report before substantial changes.** Provide a repository map, identify reusable components, risks and the smallest proposed change set.
3. **Respect existing work.** Do not overwrite uncommitted changes, replace tooling without reason, or refactor unrelated functionality.
4. **Preserve scope.** Phase 1 includes configurable profile/culture/gates, paste analysis, matching/verdict, ATS keywords and optional cover letter. It excludes CV uploads, history/duplicates, multi-user, scraping and auto-apply.
5. **Resolve blockers explicitly.** Gemini Free Tier private EEA eligibility and hosting/card/spend risk are blockers for live integration/deployment. Do not activate paid services or substitute another provider without owner approval.
6. **Use status labels.** Mark discoveries/decisions as CONFIRMED, ASSUMED or NEEDS CLARIFICATION. Do not invent user preferences or legal conclusions.
7. **Implement one phase at a time.** Deliver working increments; do not create the entire system in one large code-generation pass.
8. **Test each phase.** Run affected unit/integration/E2E checks before proceeding. Add tests alongside behavior, not afterward only.
9. **Keep changes explainable.** Record material decisions in ADRs; document dependencies and trade-offs.
10. **Protect secrets and user data.** Never commit API keys, OAuth secrets, real CV data, real ads or personal profile data. Use fictional fixtures.
11. **No silent behavior changes.** Scoring weights, gate defaults, model IDs, provider choice, persistence or retention changes require tests and documentation; material product changes require owner approval.
12. **Report honestly.** At the end of each phase, report: objective, completed behavior, changed files, migration/config changes, tests run and results, known limitations, unresolved decisions and risks. Do not claim done unless acceptance criteria were verified.
13. **Stop when blocked.** If the Gemini Free Tier eligibility cannot be verified or the required hosting introduces unapproved billing risk, stop the affected work and present options; do not assume consent.

---

# 9. Final Completion Checklist

## Product
- [ ] Owner-only sign-in; no public registration.
- [ ] Profile facts editable, approved and owner-scoped.
- [ ] Finnish/English fact variants share structured metadata.
- [ ] Skill proficiency and experience ownership distinguished.
- [ ] Team-culture preferences configurable and separate from eligibility.
- [ ] Eligibility gates configurable, evidence-backed and overrideable.
- [ ] Manual ad paste only; no scraping or URL retrieval.
- [ ] Finnish and English extraction with line-numbered evidence.
- [ ] Must-have/nice-to-have classification validated.
- [ ] Deterministic matching and score; Apply/Maybe/Skip explained.
- [ ] Skip stops ATS and letter pipeline by default.
- [ ] ATS keywords normalized and mapped to approved facts.
- [ ] Unsupported keywords never turned into claimed skills.
- [ ] Cover letter is optional and user-triggered.
- [ ] Finnish/English language selection and uncertainty handling work.
- [ ] Claim checker marks unsupported claims and stale edits correctly.
- [ ] No automatic application submission.

## Data, Security and Operations
- [ ] No permanent raw ad, URL, CV file, letter, prompt or response storage by default.
- [ ] Name/contact fields excluded from model requests.
- [ ] Secrets stored server-side and absent from repository/client/logs.
- [ ] Prompt-injection defenses and adversarial tests in place.
- [ ] Provider output schemas and evidence are validated.
- [ ] Daily and global quotas enforced atomically.
- [ ] Provider and quota errors fail visibly.
- [ ] Logging uses an allowlist without personal content.
- [ ] Hosting/billing risks verified and explicitly approved.
- [ ] Gemini Free Tier EEA private-use eligibility resolved before live activation.

## Engineering and Handoff
- [ ] Repository inspected before edits; existing conventions preserved.
- [ ] Domain code independent of framework/provider.
- [ ] Database migrations and auth tests pass.
- [ ] Unit, integration, contract, E2E and evaluation suites pass at required scope.
- [ ] CI runs from a clean checkout.
- [ ] Private deployment and rollback instructions documented.
- [ ] ADRs record important technical decisions and alternatives.
- [ ] README and architecture/security/testing/cost docs updated.
- [ ] Phase completion report lists changed files, tests, limitations and unresolved issues.

---

# Handoff Recommendations

Provide the coding agent with this specification plus the separate Human-Readable Project Plan and the actual repository. Ask it to perform repository inspection and return a proposed Phase 0/Phase 1 execution breakdown before editing files.

Before live implementation, the owner must resolve two blockers: (1) whether Gemini Developer API Free Tier is permitted for the exact privately hosted, developer-only EEA scenario; and (2) whether the chosen hosting/database setup can meet the owner's tolerance for card and billing risk. The owner should also review the seeded skill proficiency/ownership facts and confirm the default location behavior (fully remote within Finland and hybrid in Helsinki/Espoo/Vantaa are currently assumed). The number of optional letter calls allowed per day should be decided when quotas are implemented.
