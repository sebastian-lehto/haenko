# Profile Enrichment Sources

- Status: INITIAL PUBLIC-GITHUB SUGGESTIONS IMPLEMENTED
- Date: 2026-12-23

## Goal

Reduce the effort required to build a thorough profile by helping the user
turn existing work into draft profile facts.

## Candidate sources

- **GitHub:** The profile page accepts a public username without GitHub login,
  lists non-fork public repositories, and lets the user inspect one repository
  for declared languages and README technology mentions. It offers skill and
  project suggestions for review. Repository evidence does not establish
  individual ownership or proficiency.
- **Previous cover letters:** Let the user provide prior letters and extract
  candidate experience, strengths, motivations, and examples into draft
  facts. Preserve the source text or excerpt so each suggestion can be
  reviewed against what the user actually wrote.

## Safeguards and review

GitHub suggestions open the existing fact editor as drafts. They do not call
Workers AI, do not request GitHub authorization, and do not become approved
facts automatically. The user chooses repositories and reviews each proposed
fact. Public API rate-limit responses are shown to the user. Prior-cover-letter
import remains a future plan.
