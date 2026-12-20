import { describe, expect, it } from "vitest";
import { z } from "zod";

import { runAnalysis } from "./pipeline";
import type { AiProvider, AiProviderRequest } from "../ai/provider";
import type {
  ExtractedAd,
  GateConfigMap,
  ProfileFactRef,
} from "./types";
import { DEFAULT_CULTURE_PREFERENCES } from "./defaults";

const profileFacts: ProfileFactRef[] = [
  {
    id: "react",
    category: "skills",
    textFi: "React",
    textEn: "React",
    approval: "approved",
    skillLevel: "project",
    experienceType: "personal_project",
    ownership: "mine",
    structuredMetadata: { technology: "React" },
  },
  {
    id: "node",
    category: "skills",
    textFi: "Node.js",
    textEn: "Node.js",
    approval: "approved",
    skillLevel: "project",
    experienceType: "personal_project",
    ownership: "mine",
    structuredMetadata: { technology: "Node.js" },
  },
];

const gateConfig: GateConfigMap = {
  location: { enabled: false, mode: "warning", values: {} },
  seniority: { enabled: false, mode: "warning", values: {} },
  roleType: { enabled: false, mode: "warning", values: {} },
  professionalExperience: { enabled: false, mode: "warning", values: {} },
  language: { enabled: false, mode: "warning", values: {} },
};

class FakeProvider implements AiProvider {
  constructor(private readonly result: unknown) {}
  async generateJson<T>(request: AiProviderRequest<T>): Promise<T> {
    return this.result as T;
  }
}

const validExtraction: ExtractedAd = {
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
      evidence: { line: 2, quote: "React" },
    },
  ],
  niceToHave: [],
  technologies: [],
  languages: [],
  applicationLanguage: "unclear",
  redFlags: [],
};

describe("runAnalysis", () => {
  it("runs the full pipeline with a fake provider", async () => {
    const professionalFacts = [
      {
        ...profileFacts[0],
        skillLevel: "professional" as const,
        experienceType: "paid_software" as const,
      },
    ];
    const result = await runAnalysis(
      { adText: "Software Developer\nRequired: React\nHelsinki" },
      {
        provider: new FakeProvider(validExtraction),
        profileFacts: professionalFacts,
        gateConfig,
        culture: DEFAULT_CULTURE_PREFERENCES,
      },
    );

    expect(result.verdict).toBe("apply");
    expect(result.extracted.title).toBe("Software Developer");
    expect(result.scoring.score).toBeGreaterThan(0);
  });

  it("rejects empty input", async () => {
    await expect(
      runAnalysis(
        { adText: "" },
        { provider: new FakeProvider(validExtraction), profileFacts, gateConfig, culture: DEFAULT_CULTURE_PREFERENCES },
      ),
    ).rejects.toThrow();
  });

  it("throws on invalid evidence", async () => {
    const badExtraction: ExtractedAd = {
      ...validExtraction,
      mustHave: [
        {
          text: "Java",
          category: "must-have",
          evidence: { line: 99, quote: "Java" },
        },
      ],
    };
    await expect(
      runAnalysis(
        { adText: "Software Developer\nRequired: Java" },
        { provider: new FakeProvider(badExtraction), profileFacts, gateConfig, culture: DEFAULT_CULTURE_PREFERENCES },
      ),
    ).rejects.toThrow();
  });

  it("validates the extraction schema", async () => {
    class SchemaRejectingProvider implements AiProvider {
      async generateJson<T>(request: AiProviderRequest<T>): Promise<T> {
        const parsed = request.schema.safeParse({ notARealField: true });
        if (!parsed.success) {
          throw new z.ZodError(parsed.error.issues);
        }
        return parsed.data as T;
      }
    }
    await expect(
      runAnalysis(
        { adText: "Software Developer\nRequired: React" },
        {
          provider: new SchemaRejectingProvider(),
        profileFacts,
        gateConfig,
        culture: DEFAULT_CULTURE_PREFERENCES,
      },
      ),
    ).rejects.toBeInstanceOf(z.ZodError);
  });
});
