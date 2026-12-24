# Job-Family Profile Questionnaires

- Status: IMPLEMENTED
- Updated: 2026-12-25

Build configurable, one-prompt-at-a-time forms that help users create useful
profile facts for a selected job family. Start with software development.
Show related technologies together so users can mark experience and strength
without stepping through a long series of individual questions. Cover common
technical skills and concrete work practices seen across software job ads.
Include skills already in the profile; users can remove duplicates afterward.

## Software-development coverage

The initial definition groups related choices into nine screens: languages
and runtimes; web frontend; backend and APIs; mobile and desktop; databases,
storage, and data processing; cloud, containers, and delivery; testing and
quality; security, performance, and operations; and developer tools and
technical methods. Each selected technology gets its own strength rating.
Experience sources are selected once per group and explicitly apply to every
item selected in that group.

Concrete working-practice prompts cover planning and delivery, debugging,
collaboration and review, communication, learning, and AI-assisted development.
Users can skip a group or the form. Answers remain drafts for review.

## Configuration

Job-family labels, groups, choices, and practice prompts use a typed definition
in `src/app/profile/questionnaire-definitions.ts`. The questionnaire component
accepts a definition, so another occupation can provide its own groups and
prompts without changing the form behavior. Skills already in the profile are
marked in relevant groups; custom existing skills appear in a separate review
group and remain unselected until the user chooses them.

## Verification

- Typecheck and the vinext Worker build passed.
- Tests are subject to the Miniflare setup limits recorded in
  `docs/plan/profile-ui.md`.
