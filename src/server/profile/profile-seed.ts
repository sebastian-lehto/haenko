import type { ProfileFactInput } from "./profile-fact";

export const PROFILE_SEED: ReadonlyArray<
  readonly [id: string, fact: ProfileFactInput]
> = [
  [
    "education-uh-bsc",
    {
      category: "education",
      textFi: "Helsingin yliopisto: tietojenkäsittelytieteen kandidaatti.",
      textEn:
        "University of Helsinki: B.Sc. in Computer Science.",
      approval: "draft",
      skillLevel: null,
      experienceType: "studies",
      ownership: "mine",
      structuredMetadata: {
        institution: "University of Helsinki",
        degree: "B.Sc. Computer Science",
      },
    },
  ],
  [
    "education-uh-msc",
    {
      category: "education",
      textFi:
        "Helsingin yliopisto: maisteriopinnot, valmistuminen odotettu vuonna 2027.",
      textEn:
        "University of Helsinki: M.Sc. studies, expected graduation in 2027.",
      approval: "draft",
      skillLevel: null,
      experienceType: "studies",
      ownership: "mine",
      structuredMetadata: {
        institution: "University of Helsinki",
        expectedYear: 2027,
      },
    },
  ],
  [
    "skill-react",
    {
      category: "skills",
      textFi: "React ja TypeScript projektikokemuksessa.",
      textEn: "React and TypeScript through project experience.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "React" },
    },
  ],
  [
    "skill-nextjs",
    {
      category: "skills",
      textFi: "Next.js projektikokemuksessa.",
      textEn: "Next.js through project experience.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "Next.js" },
    },
  ],
  [
    "skill-react-native",
    {
      category: "skills",
      textFi: "React Native ja Expo projektikokemuksessa.",
      textEn: "React Native and Expo through project experience.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "React Native" },
    },
  ],
  [
    "skill-node",
    {
      category: "skills",
      textFi: "Node.js, Express ja Prisma projektikokemuksessa.",
      textEn: "Node.js, Express and Prisma through project experience.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "Node.js" },
    },
  ],
  [
    "skill-python",
    {
      category: "skills",
      textFi: "Python, FastAPI ja Django projektikokemuksessa.",
      textEn: "Python, FastAPI and Django through project experience.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "Python" },
    },
  ],
  [
    "skill-java",
    {
      category: "skills",
      textFi: "Java ja Spring projektikokemuksessa.",
      textEn: "Java and Spring through project experience.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "Java" },
    },
  ],
  [
    "skill-databases",
    {
      category: "skills",
      textFi: "PostgreSQL, SQLite ja MongoDB projektikokemuksessa.",
      textEn: "PostgreSQL, SQLite and MongoDB through project experience.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "Databases" },
    },
  ],
  [
    "skill-tools",
    {
      category: "skills",
      textFi:
        "Git, GitHub Actions, Docker, Robot Framework, Cypress, Playwright ja Vitest.",
      textEn:
        "Git, GitHub Actions, Docker, Robot Framework, Cypress, Playwright and Vitest.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "Development tools" },
    },
  ],
  [
    "skill-gcp",
    {
      category: "skills",
      textFi: "Jonkin verran GCP-kokemusta; AWS-kokemusta ei ole.",
      textEn: "Some GCP experience; no AWS experience.",
      approval: "draft",
      skillLevel: "exposure",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { technology: "GCP", aws: false },
    },
  ],
  [
    "project-insightkartta",
    {
      category: "projects",
      textFi: "InsightKartta: henkilökohtainen projekti.",
      textEn: "InsightKartta: personal project.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { project: "InsightKartta" },
    },
  ],
  [
    "project-movie-book",
    {
      category: "projects",
      textFi:
        "Movie-Book Recommender: tiimiprojekti, henkilökohtainen UI-/consent-toteutus sekä Cypress- ja CI-osallistuminen.",
      textEn:
        "Movie-Book Recommender: team project, personal UI/consent work plus Cypress/CI participation.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "team_project",
      ownership: "team",
      structuredMetadata: { project: "Movie-Book Recommender" },
    },
  ],
  [
    "project-micromanager",
    {
      category: "projects",
      textFi:
        "Micromanager Agent: tiimiprojekti, henkilökohtainen Telegram webhook -integraatio, admin-dashboard ja Playwright E2E-testit.",
      textEn:
        "Micromanager Agent: team project, personal Telegram webhook integration, admin dashboard and Playwright E2E tests.",
      approval: "draft",
      skillLevel: "project",
      experienceType: "team_project",
      ownership: "team",
      structuredMetadata: { project: "Micromanager Agent" },
    },
  ],
  [
    "work-other",
    {
      category: "work_experience",
      textFi:
        "Vuodesta 2018 muu työkokemus hyllytyksessä, varastossa ja kiinteistönhuollossa.",
      textEn:
        "Other employment since 2018 in shelf stocking, warehouse and property maintenance.",
      approval: "draft",
      skillLevel: null,
      experienceType: "paid_other",
      ownership: "mine",
      structuredMetadata: { paidSoftwareEmployment: false },
    },
  ],
  [
    "language-finnish",
    {
      category: "languages",
      textFi: "Suomi: äidinkieli.",
      textEn: "Finnish: native.",
      approval: "draft",
      skillLevel: null,
      experienceType: null,
      ownership: "mine",
      structuredMetadata: { language: "Finnish", level: "native" },
    },
  ],
  [
    "language-english",
    {
      category: "languages",
      textFi: "Englanti: erinomainen.",
      textEn: "English: excellent.",
      approval: "draft",
      skillLevel: null,
      experienceType: null,
      ownership: "mine",
      structuredMetadata: { language: "English", level: "excellent" },
    },
  ],
  [
    "language-swedish",
    {
      category: "languages",
      textFi: "Ruotsi: perusteet.",
      textEn: "Swedish: basic.",
      approval: "draft",
      skillLevel: null,
      experienceType: null,
      ownership: "mine",
      structuredMetadata: { language: "Swedish", level: "basic" },
    },
  ],
  [
    "practice-teamwork",
    {
      category: "working_practices",
      textFi:
        "Scrum, päivittäiset tapaamiset, retrospektiivit, pull requestit, CI, viestintä ja itsenäinen työ.",
      textEn:
        "Scrum, daily meetings, retrospectives, pull requests, CI, communication and independent work.",
      approval: "draft",
      skillLevel: null,
      experienceType: null,
      ownership: "mine",
      structuredMetadata: { practice: "Teamwork" },
    },
  ],
];

export const PROFILE_POLISH_SEED: ReadonlyArray<
  readonly [id: string, fact: ProfileFactInput]
> = [
  [
    "skill-automation-root-cause",
    {
      category: "skills",
      textFi: "Automatisoin toistuvia tehtäviä ja selvitän ohjelmisto-ongelmien juurisyitä projektityössä.",
      textEn: "I automate repetitive tasks and investigate software problems to fix their root causes in projects.",
      approval: "approved",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { skills: ["automation", "root cause analysis"] },
    },
  ],
  [
    "skill-product-quality",
    {
      category: "skills",
      textFi: "Kiinnitän huomiota yksityiskohtiin ja varmistan ominaisuuksien toimivuuden testeillä.",
      textEn: "I pay attention to detail and verify that product features work as intended with tests.",
      approval: "approved",
      skillLevel: "project",
      experienceType: "personal_project",
      ownership: "mine",
      structuredMetadata: { skills: ["attention to detail", "product quality", "testing"] },
    },
  ],
  [
    "practice-team-collaboration",
    {
      category: "working_practices",
      textFi: "Tiimiprojektikokemusta Scrumissa, päivittäisissä tapaamisissa, retrospektiiveissä ja pull request -yhteistyössä.",
      textEn: "Team project experience using Scrum, daily meetings, retrospectives and pull request collaboration.",
      approval: "approved",
      skillLevel: "project",
      experienceType: "team_project",
      ownership: "team",
      structuredMetadata: { practices: ["Scrum", "retrospectives", "pull requests"] },
    },
  ],
];
