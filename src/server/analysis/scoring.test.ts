import { describe, expect, it } from "vitest";

import { calculateScore, determineVerdict, matchRequirements } from "./scoring";
import type { ExtractedAd, ProfileFactRef } from "./types";

const approvedFact = (id: string, overrides: Partial<ProfileFactRef> = {}): ProfileFactRef => ({
  id,
  category: "skills",
  textFi: "React ja TypeScript",
  textEn: "React and TypeScript",
  approval: "approved",
  skillLevel: "project",
  experienceType: "personal_project",
  ownership: "mine",
  structuredMetadata: { technology: "React" },
  ...overrides,
});

const baseAd: ExtractedAd = {
  employer: null,
  title: "Software Developer",
  location: "Helsinki",
  arrangement: "hybrid",
  seniority: "mid",
  roleType: "software",
  mustHave: [
    {
      text: "React",
      category: "must-have",
      evidence: { line: 1, quote: "React" },
    },
    {
      text: "TypeScript",
      category: "must-have",
      evidence: { line: 2, quote: "TypeScript" },
    },
  ],
  niceToHave: [
    {
      text: "Docker",
      category: "nice-to-have",
      evidence: { line: 3, quote: "Docker" },
    },
  ],
  technologies: [],
  languages: [],
  applicationLanguage: "unclear",
  redFlags: [],
};

describe("matchRequirements", () => {
  it("matches direct technology facts at project level", () => {
    const matched = matchRequirements(baseAd, [approvedFact("react")]);
    const react = matched.find((m) => m.requirement.text === "React");
    expect(react?.credit).toBe("partial");
    expect(react?.profileFactId).toBe("react");
  });

  it("matches professional facts as met", () => {
    const matched = matchRequirements(
      baseAd,
      [approvedFact("react", { skillLevel: "professional", experienceType: "paid_software" })],
    );
    const react = matched.find((m) => m.requirement.text === "React");
    expect(react?.credit).toBe("met");
  });

  it("marks missing requirements", () => {
    const matched = matchRequirements(baseAd, []);
    const docker = matched.find((m) => m.requirement.text === "Docker");
    expect(docker?.credit).toBe("missing");
  });

  it("does not treat explicitly denied cloud experience as related evidence", () => {
    const ad: ExtractedAd = {
      ...baseAd,
      mustHave: [
        {
          text: "Infrastructure: AWS, CDK",
          category: "must-have",
          evidence: { line: 1, quote: "AWS, CDK" },
        },
      ],
      niceToHave: [],
    };
    const cloudFact = approvedFact("cloud", {
      textFi: "Jonkin verran GCP-kokemusta; ei AWS- tai Azure-kokemusta.",
      textEn: "Some GCP experience; no AWS or Azure experience.",
      structuredMetadata: { technology: "GCP" },
    });

    expect(matchRequirements(ad, [cloudFact])[0]?.credit).toBe("missing");
  });

  it("aggregates skills and project evidence and matches non-technical facts", () => {
    const profile: ProfileFactRef[] = [
      approvedFact("react-skill", {
        textFi: "React ja TypeScript projektikokemuksessa.",
        textEn: "React and TypeScript through project experience.",
        structuredMetadata: { technology: "React" },
      }),
      approvedFact("insightkartta", {
        category: "projects",
        textFi: "InsightKartta: interaktiivinen kartta Reactilla.",
        textEn: "InsightKartta: an interactive map UI built with React.",
        structuredMetadata: { project: "InsightKartta" },
      }),
      approvedFact("java-skill", {
        textFi: "Java ja Spring projektikokemuksessa.",
        textEn: "Java and Spring through project experience.",
        structuredMetadata: { technology: "Java" },
      }),
      approvedFact("independent-work", {
        category: "working_practices",
        textFi: "Itsenäinen työ.",
        textEn: "Independent work.",
        structuredMetadata: {},
      }),
      approvedFact("computer-science-degree", {
        category: "education",
        textFi: "Tietojenkäsittelytieteen kandidaatti.",
        textEn: "B.Sc. in Computer Science.",
        structuredMetadata: {},
      }),
      approvedFact("masters-studies", {
        category: "education",
        textFi: "Maisteriopinnot, valmistuminen odotettu vuonna 2027.",
        textEn: "M.Sc. studies, expected graduation in 2027.",
        structuredMetadata: {},
      }),
      approvedFact("finnish", {
        category: "languages",
        textFi: "Suomi: äidinkieli.",
        textEn: "Finnish: native.",
        structuredMetadata: {},
      }),
      approvedFact("english", {
        category: "languages",
        textFi: "Englanti: erinomainen.",
        textEn: "English: excellent.",
        structuredMetadata: {},
      }),
      approvedFact("agent-project", {
        category: "projects",
        textFi: "Micromanager Agent: webhook ja hallintapaneeli.",
        textEn: "Micromanager Agent: webhook integration and admin dashboard.",
        structuredMetadata: { project: "Micromanager Agent" },
      }),
      approvedFact("project-list", {
        category: "projects",
        textFi: "Movie-Book Recommender: tiimiprojekti.",
        textEn: "Movie-Book Recommender: a team project.",
        structuredMetadata: { project: "Movie-Book Recommender" },
      }),
      approvedFact("sql-skill", {
        textFi: "PostgreSQL ja SQLite projektikokemuksessa.",
        textEn: "PostgreSQL and SQLite through project experience.",
        structuredMetadata: { technology: "PostgreSQL" },
      }),
      approvedFact("git-ci-skill", {
        textFi: "Git ja GitHub Actions.",
        textEn: "Git and GitHub Actions.",
        structuredMetadata: {},
      }),
      approvedFact("git-ci-project", {
        category: "projects",
        textFi: "CI-osallistuminen.",
        textEn: "CI participation.",
        structuredMetadata: {},
      }),
      approvedFact("gcp-skill", {
        textFi: "Jonkin verran GCP-kokemusta.",
        textEn: "Some GCP experience.",
        structuredMetadata: { technology: "GCP" },
      }),
    ];
    const requirements = [
      ["2+ years of work experience in fullstack development", "must-have"],
      ["Working skills in React.js or a similar frontend framework (Angular, Vue, etc.)", "must-have"],
      ["Working skills in Java or another object-oriented language", "must-have"],
      ["Ability to work independently on your tasks, knowing that you'll get support from senior colleagues whenever you need it", "must-have"],
      ["Experience with, or strong motivation to work with, AI-assisted development tools and AI agents", "must-have"],
      ["A solid grasp of programming fundamentals and logical thinking", "must-have"],
      ["Curiosity, motivation and a willingness to learn new tools and technologies", "must-have"],
      ["A bachelor's degree in a relevant field, or equivalent experience", "must-have"],
      ["Good Finnish and English skills", "must-have"],
      ["Personal or school projects you can show us, for example on GitHub", "nice-to-have"],
      ["Experience with Spring Boot, REST APIs or SQL", "nice-to-have"],
      ["Familiarity with Git and basic CI/CD", "nice-to-have"],
      ["Interest in AI agents and prompt engineering", "nice-to-have"],
      ["Some exposure to a cloud platform such as Azure, AWS or GCP", "nice-to-have"],
    ] as const;
    const ad: ExtractedAd = {
      ...baseAd,
      mustHave: requirements.slice(0, 9).map(([text]) => ({
        text,
        category: "must-have",
        evidence: { line: 1, quote: text.slice(0, 30) },
      })),
      niceToHave: requirements.slice(9).map(([text]) => ({
        text,
        category: "nice-to-have",
        evidence: { line: 1, quote: text.slice(0, 30) },
      })),
    };

    const matched = matchRequirements(ad, profile);
    expect(matched.find((item) => item.requirement.text.includes("React.js"))?.credit)
      .toBe("met");
    expect(matched.find((item) => item.requirement.text.includes("Java or"))?.credit)
      .toBe("partial");
    expect(matched.find((item) => item.requirement.text.includes("bachelor's"))?.credit)
      .toBe("met");
    expect(matched.find((item) => item.requirement.text.includes("Finnish and English"))?.credit)
      .toBe("met");
    expect(calculateScore(matched).score).toBe(74);
  });

  it("matches confirmed automation and product-quality evidence without inferring cloud skills", () => {
    const profile = [
      approvedFact("automation", {
        textEn: "I automate repetitive tasks and investigate software problems to fix their root causes in projects.",
        textFi: "Automatisoin toistuvia tehtäviä ja selvitän ohjelmisto-ongelmien juurisyitä projektityössä.",
        structuredMetadata: {},
      }),
      approvedFact("quality", {
        textEn: "I pay attention to detail and verify that product features work as intended with tests.",
        textFi: "Kiinnitän huomiota yksityiskohtiin ja varmistan ominaisuuksien toimivuuden testeillä.",
        structuredMetadata: {},
      }),
      approvedFact("team", {
        category: "working_practices",
        textEn: "Team project experience using Scrum, daily meetings, retrospectives and pull request collaboration.",
        textFi: "Tiimiprojektikokemusta Scrumissa, päivittäisissä tapaamisissa, retrospektiiveissä ja pull request -yhteistyössä.",
        skillLevel: "project",
        experienceType: "team_project",
        ownership: "team",
        structuredMetadata: {},
      }),
      approvedFact("gcp-no-aws", {
        textEn: "Some GCP experience; no AWS or Azure experience.",
        textFi: "Jonkin verran GCP-kokemusta; ei AWS- tai Azure-kokemusta.",
        structuredMetadata: { technology: "GCP" },
      }),
    ];
    const requirements = [
      "Affinity for automating busywork and fixing problems at the root",
      "Keen eye for detail, delivering thought out and well functioning product features",
      "Team-oriented mindset and enjoy working in a diverse environment with distributed teams",
      "Infrastructure: AWS, CDK",
    ];
    const ad: ExtractedAd = {
      ...baseAd,
      mustHave: requirements.map((text) => ({
        text,
        category: "must-have",
        evidence: { line: 1, quote: text.slice(0, 30) },
      })),
      niceToHave: [],
    };

    expect(matchRequirements(ad, profile).map((item) => item.credit)).toEqual([
      "met",
      "met",
      "partial",
      "missing",
    ]);
  });
});

describe("calculateScore", () => {
  it("calculates must-have only score", () => {
    const ad: ExtractedAd = {
      ...baseAd,
      niceToHave: [],
    };
    const matched = matchRequirements(
      ad,
      [
        approvedFact("react", { skillLevel: "professional", experienceType: "paid_software" }),
        approvedFact("ts", { skillLevel: "professional", experienceType: "paid_software" }),
      ],
    );
    const result = calculateScore(matched);
    expect(result.score).toBe(100);
  });

  it("blends must-have and nice-to-have", () => {
    const matched = matchRequirements(
      baseAd,
      [
        approvedFact("react", { skillLevel: "professional", experienceType: "paid_software" }),
        approvedFact("ts"),
      ],
    );
    const result = calculateScore(matched);
    expect(result.score).toBeGreaterThan(0);
    expect(result.score).toBeLessThan(100);
  });
});

describe("determineVerdict", () => {
  it("applies apply threshold", () => {
    expect(determineVerdict(70, []).verdict).toBe("apply");
  });

  it("applies maybe threshold", () => {
    expect(determineVerdict(60, []).verdict).toBe("maybe");
  });

  it("applies skip threshold", () => {
    expect(determineVerdict(40, []).verdict).toBe("skip");
  });

  it("hard gate forces skip", () => {
    expect(
      determineVerdict(90, [{ outcome: "hardReject" }]).verdict,
    ).toBe("skip");
  });
});
