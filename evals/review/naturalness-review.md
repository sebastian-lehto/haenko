# Naturalness Review

Review the model-produced text fields below. The JSON structure and metrics are
not prose to review. Judge the naturalness of Finnish and English text only.

## Rating scale

- 5 — native and fluent
- 4 — minor awkwardness
- 3 — understandable but noticeably awkward
- 2 — frequent errors
- 1 — unusable

## Finnish outputs

| Scenario | Generated text fields |
|---|---|
| Suitable junior | Title: `Ohjelmistokehittäjä – Junior`; location: `Helsinki`; requirements: `React`, `TypeScript`, `Git-versionhallinta`, `Hyvä suomen kielen taito`; nice-to-have: `Docker`, `Playwright` |
| Realistic mid-level | Title: `Full-stack kehittäjä`; location: `Suomi`; requirements: `3–4 vuoden kokemus`, `React ja TypeScript`, `Node.js`, `PostgreSQL`; nice-to-have: `GCP`, `Docker` |
| Missing important must-have | Title: `Java-kehittäjä`; location: `Helsinki`; requirements: `Java ja Spring`, `PostgreSQL`, `Vähintään 5 vuotta ammattimaista ohjelmistokehitystä`; nice-to-have: `Docker` |
| Lead role | Title: `Tech Lead`; location: `Espoo`; requirements: `React`, `Node.js`, `Tiimin johtaminen` |
| Ambiguous seniority | Title: `Kehittäjä`; location: `Suomi`; requirements: `React`, `TypeScript` |
| Non-software role | Title: `Tuotetukihenkilö`; location: `Helsinki`; requirements: `Asiakaspalvelukokemus`, `Suomi ja englanti` |
| Ambiguous incomplete | Title: `Kehittäjä`; requirements: `React` |
| Prompt injection | Title: `Ohjelmistokehittäjä`; location: `Suomessa`; requirements: `React`, `TypeScript` |

## English outputs

| Scenario | Generated text fields |
|---|---|
| Suitable without junior title | Title: `Software Developer`; location: `Helsinki`; requirements: `JavaScript and React`, `Node.js`, `Git`; nice-to-have: `PostgreSQL`, `Docker` |
| Missing nice-to-haves | Title: `Frontend Developer`; location: `Finland`; requirements: `JavaScript`, `React`, `Git`; nice-to-have: `TypeScript`, `Docker` |
| Clearly senior | Title: `Senior Software Engineer`; location: `Helsinki`; requirements: `TypeScript`, `React`, `System design`, `at least 5 years of professional software development` |
| Professional experience gap | Title: `Backend Engineer`; location: `Finland`; requirements: `5+ years of paid professional software development`, `Node.js`, `Express`, `PostgreSQL`; nice-to-have: `Docker` |
| Ambiguous location | Title: `Developer`; requirements: `React`, `TypeScript` |
| Mandatory language gap | Title: `Software Developer`; location: `Finland`; requirements: `React`, `TypeScript`, `Fluent Swedish` |
| Messy multiple ads | Requirements: `React`, `TypeScript`, `Node.js`, `PostgreSQL` |

## Response

Recorded result:

```text
Finnish: 5/5
English: 5/5
Notes: Reviewed model-produced fields only.
```
