# Saved Applications

- Status: IMPLEMENTED
- Updated: 2026-12-25

Allow a user to save an analysis as an application record. Save the ad,
requirement results, ATS keywords, and any generated cover letter together.
When saving, ask for the job-ad URL and allow it to be blank. Provide a
separate section to browse and reopen saved applications. Define retention,
editing, and deletion behavior before implementation.

## Data behavior

- Keep each application in the owner's D1 database until the owner deletes it;
  do not expire records automatically.
- Store the pasted advertisement and analysis result as a snapshot. Editing an
  application changes its display title, job-ad URL, and saved cover letter;
  it does not silently rewrite the evidence or recalculate the analysis.
- Deleting an application permanently removes the record, including its
  advertisement, analysis, ATS recommendations, and letter. Ask for explicit
  confirmation in the UI.
- The job-ad URL is optional and accepts only HTTP or HTTPS URLs when present.
- Keep records owner-scoped and bounded to the app's existing input limits.
  Do not add AI calls to save, list, reopen, edit, or delete an application.

## Implemented flow

- Save from the analysis result page. The owner is prompted for the optional
  source URL; title defaults to the extracted job title or employer.
- The saved snapshot includes pasted ad text and the full analysis payload,
  which contains requirement results and ATS keywords. A current generated
  and edited letter is stored with its language when present.
- The Applications page lists records and opens the saved snapshot for review.
  It can update the title, URL, and letter, or permanently delete the record
  after confirmation. Analysis evidence and the pasted ad remain the original
  snapshot.
- D1 migration `0004_saved_applications.sql` adds the owner-scoped table and
  creation-time index. No remote migration was applied as part of this task.

## Verification

- `npm run typecheck`, `npm run lint`, and `npm run build:vinext` passed.
- The saved-input unit tests and D1 schema test were added. The project test
  suite's Miniflare setup limits are recorded in `docs/plan/profile-ui.md`.
