import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  selectLanguage,
  verifyLetterClaims,
  generateLetter,
  type CoverLetterInput,
} from "./letter";
import type { AiProvider, AiProviderRequest } from "../ai/provider";
import type { AnalysisResult, ProfileFactRef } from "../analysis/types";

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

const baseAnalysis: AnalysisResult = {
  extracted: {
    employer: null,
    title: "Software Developer",
    location: "Helsinki",
    arrangement: "hybrid",
    seniority: "mid",
    roleType: "software",
    mustHave: [
      {
        text: "React",
        category: "must-have" as const,
        evidence: { line: 1, quote: "React" },
      },
    ],
    niceToHave: [],
    technologies: ["React"],
    languages: ["Finnish"],
    applicationLanguage: "fi",
    redFlags: [],
  },
  gates: [],
  scoring: {
    mustHaveCoverage: 1,
    niceToHaveCoverage: 0,
    score: 80,
    matchedRequirements: [
      {
        requirement: {
          text: "React",
          category: "must-have",
          evidence: { line: 1, quote: "React" },
        },
        credit: "met",
        profileFactId: "react",
        explanation: "Supported.",
      },
    ],
  },
  verdict: "apply",
  atsKeywords: [],
};

describe("selectLanguage", () => {
  it("honors explicit Finnish request", () => {
    expect(selectLanguage(baseAnalysis.extracted, "fi").language).toBe("fi");
  });

  it("uses the extracted ad language even when the location is Helsinki", () => {
    const ad = {
      ...baseAnalysis.extracted,
      location: "Helsinki",
      applicationLanguage: "en" as const,
    };
    expect(selectLanguage(ad, undefined).language).toBe("en");
  });

  it("detects Finnish from Finnish requirement wording", () => {
    const ad = {
      ...baseAnalysis.extracted,
      applicationLanguage: "unclear" as const,
      mustHave: [{
        text: "Haen ohjelmistokehittäjän tehtävään ja etsimme osaamista",
        category: "must-have" as const,
        evidence: { line: 1, quote: "Haen ohjelmistokehittäjän tehtävään" },
      }],
    };
    expect(selectLanguage(ad, undefined).language).toBe("fi");
  });

  it("flags unclear language for user choice", () => {
    const ad = { ...baseAnalysis.extracted, applicationLanguage: "unclear" as const, location: "Tokyo" };
    const result = selectLanguage(ad, undefined);
    expect(result.needsChoice).toBe(true);
  });
});

describe("verifyLetterClaims", () => {
  it("supports a technology with an approved fact", () => {
    const claims = verifyLetterClaims("I know React.", [approvedFact("react")]);
    const react = claims.find((c) => c.claim.includes("react"));
    expect(react?.supported).toBe(true);
  });

  it("flags unsupported technology", () => {
    const claims = verifyLetterClaims("I know AWS.", []);
    const aws = claims.find((c) => c.claim.includes("aws"));
    expect(aws?.supported).toBe(false);
    expect(aws?.issue).toBeDefined();
  });

  it("flags professional wording without paid-software fact", () => {
    const claims = verifyLetterClaims(
      "I have 5 years of professional software development experience.",
      [approvedFact("react")],
    );
    expect(claims.some((c) => !c.supported && c.claim.includes("Paid professional"))).toBe(true);
  });

  it("accepts professional wording with paid-software fact", () => {
    const claims = verifyLetterClaims(
      "I have 5 years of professional software development experience.",
      [paidFact("node")],
    );
    expect(claims.filter((c) => !c.supported)).toHaveLength(0);
  });
});

class FakeProvider implements AiProvider {
  constructor(private readonly result: unknown) {}
  async generateJson<T>(request: AiProviderRequest<T>): Promise<T> {
    return this.result as T;
  }
}

describe("generateLetter", () => {
  it("generates a letter in the detected language", async () => {
    const provider = new FakeProvider({
      greeting: "Hei,",
      paragraphs: [
        "Haen ohjelmistokehittäjän tehtävään ja opiskelen tietojenkäsittelytiedettä.",
        "Olen käyttänyt Reactia omissa ohjelmistoprojekteissani.",
        "Olen toteuttanut käyttöliittymiä ja testannut niitä.",
        "Tiimiprojektit ovat opettaneet minulle yhteistyötä.",
        "Kerron mielelläni lisää kokemuksestani. Kiitos ajastanne.",
      ],
      language: "fi",
    });
    const input: CoverLetterInput = { analysis: baseAnalysis };

    const result = await generateLetter(
      provider,
      [approvedFact("react")],
      input,
    );

    expect(result.language).toBe("fi");
    expect(result.letter).toContain("React");
  });

  it("rejects malformed provider output", async () => {
    class BadProvider implements AiProvider {
      async generateJson<T>(request: AiProviderRequest<T>): Promise<T> {
        const parsed = request.schema.safeParse({ letter: "x" });
        if (!parsed.success) {
          throw new z.ZodError(parsed.error.issues);
        }
        return parsed.data as T;
      }
    }
    await expect(
      generateLetter(new BadProvider(), [approvedFact("react")], {
        analysis: baseAnalysis,
      }),
    ).rejects.toThrow();
  });
});
