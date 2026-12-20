import { describe, expect, it } from "vitest";

import { buildAtsKeywords, extractKeywords } from "./ats";
import type { ExtractedAd, MatchedRequirement, ProfileFactRef } from "./types";

const approvedFact = (
  id: string,
  tech: string,
  overrides: Partial<ProfileFactRef> = {},
): ProfileFactRef => ({
  id,
  category: "skills",
  textFi: `${tech} osaaminen`,
  textEn: `${tech} skills`,
  approval: "approved",
  skillLevel: "project",
  experienceType: "personal_project",
  ownership: "mine",
  structuredMetadata: { technology: tech },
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
  ],
  niceToHave: [],
  technologies: ["React", "TypeScript"],
  languages: [],
  applicationLanguage: "unclear",
  redFlags: [],
};

describe("extractKeywords", () => {
  it("extracts technology keywords", () => {
    const keywords = extractKeywords(baseAd);
    expect(keywords).toContain("react");
    expect(keywords).toContain("typescript");
  });
});

describe("buildAtsKeywords", () => {
  it("classifies supported keywords", () => {
    const matched: MatchedRequirement[] = [];
    const keywords = buildAtsKeywords(
      baseAd,
      matched,
      [approvedFact("react", "React", { skillLevel: "professional", experienceType: "paid_software" })],
    );
    const react = keywords.find((k) => k.keyword === "react");
    expect(react?.classification).toBe("supported");
    expect(react?.profileFactId).toBe("react");
  });

  it("classifies unsupported keywords", () => {
    const matched: MatchedRequirement[] = [];
    const keywords = buildAtsKeywords(baseAd, matched, []);
    const helsinki = keywords.find((k) => k.keyword === "helsinki");
    expect(helsinki?.classification).toBe("unsupported");
  });
});
