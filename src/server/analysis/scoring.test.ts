import { describe, expect, it } from "vitest";

import { calculateScore, determineVerdict, matchRequirements } from "./scoring";
import type { ExtractedAd, MatchCredit, ProfileFactRef } from "./types";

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

const paidFact = (id: string): ProfileFactRef =>
  approvedFact(id, {
    skillLevel: "professional",
    experienceType: "paid_software",
    structuredMetadata: { technology: "Node.js" },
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
