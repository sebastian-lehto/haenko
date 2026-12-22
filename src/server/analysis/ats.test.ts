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
    expect(keywords).not.toContain("developer");
    expect(keywords).not.toContain("helsinki");
  });

  it("keeps recruiter-searchable terms and drops sentence fragments", () => {
    const ad: ExtractedAd = {
      ...baseAd,
      title: "Junior Fullstack Developer",
      mustHave: [
        {
          text: "Familiarity with many of the following technologies:",
          category: "must-have",
          evidence: { line: 1, quote: "Familiarity with many" },
        },
        {
          text: "Backend: Node, Express, GraphQL",
          category: "must-have",
          evidence: { line: 2, quote: "Backend: Node" },
        },
        {
          text: "Affinity for automating busywork and fixing problems at the root",
          category: "must-have",
          evidence: { line: 3, quote: "Affinity for automating" },
        },
      ],
    };
    const keywords = extractKeywords(ad);

    expect(keywords).toContain("fullstack");
    expect(keywords).toContain("node.js");
    expect(keywords).toContain("express");
    expect(keywords).toContain("graphql");
    expect(keywords).toContain("automation");
    expect(keywords).toContain("root cause analysis");
    expect(keywords).not.toContain("junior");
    expect(keywords).not.toContain("familiarity");
    expect(keywords).not.toContain("technologies");
  });

  it("keeps short explicit technologies outside the built-in vocabulary", () => {
    const keywords = extractKeywords({
      ...baseAd,
      technologies: ["Kubernetes", "Modern technologies"],
    });
    expect(keywords).toContain("kubernetes");
    expect(keywords).not.toContain("modern technologies");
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
    expect(helsinki).toBeUndefined();
  });

  it("does not mark explicitly denied cloud platforms as partial", () => {
    const ad: ExtractedAd = {
      ...baseAd,
      technologies: ["AWS", "Azure", "GCP"],
      mustHave: [
        {
          text: "Infrastructure: AWS, CDK",
          category: "must-have",
          evidence: { line: 1, quote: "AWS, CDK" },
        },
      ],
    };
    const keywords = buildAtsKeywords(ad, [], [
      approvedFact("cloud", "GCP", {
        textEn: "Some GCP experience; no AWS or Azure experience.",
        textFi: "Jonkin verran GCP-kokemusta; ei AWS- tai Azure-kokemusta.",
      }),
    ]);

    expect(keywords.find((item) => item.keyword === "aws")?.classification)
      .toBe("unsupported");
    expect(keywords.find((item) => item.keyword === "azure")?.classification)
      .toBe("unsupported");
    expect(keywords.find((item) => item.keyword === "gcp")?.classification)
      .toBe("partial");
  });
});
