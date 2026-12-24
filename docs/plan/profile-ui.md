# Profile UI and Structured Facts

- Status: IMPLEMENTED
- Updated: 2026-12-25

Make profile facts compact, scannable, and explicit:

- Replace skill-state labels such as draft and denied with a simpler fact
  lifecycle; decide how unreviewed and excluded suggestions should work
  before removing their states.
- Give skill strength levels a shared meaning: a slider with a concise
  description for each level shown beside it.
- Structure education with institution, degree type, and status (ongoing or
  graduated).
- Make education and language cards compact bars at the top. Give work
  experience and projects a larger section. Show short skill names in a
  scrollable three-column matrix, ordered strongest first, beside a wider
  working-practices section.

Keep the layout responsive and preserve clear editing and evidence review.

## Decisions and implementation

- The user-facing fact lifecycle is **Needs review**, **Approved**, or
  **Excluded**. New and imported facts remain in Needs review until accepted.
  Excluded facts stay available for editing or deletion but do not influence
  analysis or letters. The existing stored `draft` and `rejected` values map
  to the clearer labels, so this UI change does not rewrite existing records.
- Skill strength remains a 1–10 self-rating. Each point has a shared short
  description, shown beside the slider in both profile editing and the
  questionnaire. The score is a user's estimate, not an externally verified
  proficiency claim.
- Education records use institution, education or degree type, and an
  ongoing/graduated status for new facts. Existing records without a status
  display “Status not recorded” until the user supplies one.
- Education and language facts use compact summary cards. Skills use a
  scrollable three-column matrix ordered strongest first; working practices,
  work experience, and projects receive the larger workspace area.

## Verification

- Typecheck and the vinext Worker build passed.
- `npm run check` was attempted. The Next build could not fetch Google Fonts
  in this environment, six Miniflare D1 suites timed out during setup after
  the sandbox denied local binds, and the npm audit request could not resolve
  the registry. The other 91 tests passed; the six suites reported 11 skipped
  tests while their setup failed.
