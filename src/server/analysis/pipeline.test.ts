import { describe, expect, it } from "vitest";
import { z } from "zod";

import { runAnalysis } from "./pipeline";
import type { AiProvider, AiProviderRequest } from "../ai/provider";
import { ProviderFailure } from "../ai/provider";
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

  it("filters invalid evidence instead of throwing", async () => {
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
    const result = await runAnalysis(
      { adText: "Software Developer\nRequired: Java" },
      {
        provider: new FakeProvider(badExtraction),
        profileFacts,
        gateConfig,
        culture: DEFAULT_CULTURE_PREFERENCES,
      },
    );
    expect(result.extracted.mustHave).toHaveLength(0);
  });

  it("rejects when extraction fails after retries", async () => {
    class AlwaysFailingProvider implements AiProvider {
      async generateJson<T>(request: AiProviderRequest<T>): Promise<T> {
        throw new ProviderFailure("MALFORMED_OUTPUT", "test failure");
      }
    }
    await expect(
      runAnalysis(
        { adText: "Software Developer\nRequired: React" },
        {
          provider: new AlwaysFailingProvider(),
          profileFacts,
          gateConfig,
          culture: DEFAULT_CULTURE_PREFERENCES,
        },
      ),
    ).rejects.toBeInstanceOf(ProviderFailure);
  });

  it("passes schema validation when extracted location/title are empty", async () => {
    const emptyExtraction: ExtractedAd = {
      ...validExtraction,
      employer: null,
      title: null,
      location: null,
      mustHave: [],
      niceToHave: [],
    };
    const result = await runAnalysis(
      { adText: "Software Developer" },
      {
        provider: new FakeProvider(emptyExtraction),
        profileFacts,
        gateConfig,
        culture: DEFAULT_CULTURE_PREFERENCES,
      },
    );
    expect(result.verdict).toBeDefined();
    expect(result.extracted.title).toBeNull();
  });
});
