# Profile Enrichment

- Status: GitHub username lookup implemented; direct repository import planned
- Updated: 2026-12-24

## Goal

Reduce the effort required to build a thorough profile by helping the user
turn existing work into draft profile facts.

## GitHub repository import

The current public-username lookup can hit GitHub's unauthenticated API rate
limit. Plan an alternative that accepts a public repository URL, fetches that
repository's public metadata and README, and suggests technologies and a
project fact. Keep it no-login and low effort. Clearly report unavailable,
private, oversized, or inaccessible repositories. A URL-based fetch still
uses GitHub's public API and may be rate limited; consider a GitHub web URL
fallback only if it can be implemented reliably and within acceptable terms.

Repository evidence does not establish individual ownership or proficiency.
Suggestions must remain reviewable and never become approved facts
automatically.

## Previous cover letters

Let the user provide prior letters and extract candidate experience,
strengths, motivations, and examples into draft facts. Preserve the source
text or excerpt so each suggestion can be reviewed against what the user
actually wrote. This remains a future idea.

## Safeguards and review

Current GitHub suggestions open the existing fact editor as drafts. They do
not request GitHub authorization or become approved automatically. Keep future
repository import bounded and preserve user review.
