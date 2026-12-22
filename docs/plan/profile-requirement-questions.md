# Profile Requirement Questions

- Status: FUTURE PLAN
- Date: 2026-12-22

## Purpose

Improve requirement matching by letting the user add structured, approved
profile evidence for common requirements that are not reliably captured by a
technology list. In particular, Haenko currently gives only partial credit for
AI-assisted development even though the user actively works with AI-assisted
coding agents.

Questions should help the user state concrete evidence and scope. They must
not turn an unanswered question into a negative claim or add an experience the
user has not confirmed. Answers should be editable and explicitly approved
before they affect matching.

## Candidate questions

- **AI-assisted development:** Which coding assistants or agents have you used
  (for example Copilot, Claude Code, Cursor, or others), and for what tasks?
  Have you used them in personal, school, or work projects? How do you review
  and verify their output?
- **Automation and problem solving:** Describe a repetitive task, defect, or
  unclear problem you investigated. What did you automate or change, and what
  was the result?
- **Quality and attention to detail:** What testing, review, or validation
  practices have you used to catch errors or improve a product?
- **Teamwork:** What kinds of team projects or collaboration have you done?
  What was your role? Ask about tradeoffs only if the user has relevant
  experience; do not imply it from teamwork alone.
- **Independent work and learning:** What examples show that you can take
  ownership of tasks, ask for help when appropriate, or learn a new tool?
- **Production and distributed work:** Ask about these only when relevant to
  the target role, and keep them unanswered unless the user supplies evidence.

## Design notes

Present these as optional prompts on the profile page, likely grouped by
requirement theme. Let the user draft or skip each answer, retain Finnish and
English text, and require explicit approval before matching uses it. Keep
answers grounded in the user's own examples and distinguish direct experience,
project experience, and motivation.
