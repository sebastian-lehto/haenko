# Profile Enrichment Sources

- Status: FUTURE PLAN
- Date: 2026-12-23

## Goal

Reduce the effort required to build a thorough profile by helping the user
turn existing work into draft profile facts.

## Candidate sources

- **GitHub:** With the user's explicit account connection and repository
  selection, inspect project metadata and source code to suggest skills,
  project summaries, and evidence of the user's contributions. Treat all
  suggestions as drafts: repository contents and commit history do not always
  establish individual ownership or proficiency.
- **Previous cover letters:** Let the user provide prior letters and extract
  candidate experience, strengths, motivations, and examples into draft
  facts. Preserve the source text or excerpt so each suggestion can be
  reviewed against what the user actually wrote.

## Safeguards and review

Never add imported suggestions directly as approved facts. Show the user the
source and proposed wording, distinguish observed evidence from inference, and
require editing and approval before a suggestion affects matching or future
letters. Make source access revocable and let the user choose what to import.
