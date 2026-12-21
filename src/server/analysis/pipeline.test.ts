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

class TwoPassFakeProvider implements AiProvider {
  private calls = 0;
  constructor(
    private readonly structure: unknown,
    private readonly requirements: unknown,
  ) {}
  async generateJson<T>(request: AiProviderRequest<T>): Promise<T> {
    this.calls += 1;
    if (this.calls === 1) {
      return this.structure as T;
    }
    return this.requirements as T;
  }
}

const validStructure = {
  employer: null,
  title: "Software Developer",
  location: "Helsinki",
  arrangement: "hybrid",
  seniority: "mid",
  roleType: "software",
  technologies: [],
  languages: [],
  applicationLanguage: "unclear",
  redFlags: [],
};

const validRequirements = {
  mustHave: [{ text: "React", line: 2 }],
  niceToHave: [],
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
        provider: new TwoPassFakeProvider(validStructure, validRequirements),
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
        {
          provider: new TwoPassFakeProvider(validStructure, validRequirements),
          profileFacts,
          gateConfig,
          culture: DEFAULT_CULTURE_PREFERENCES,
        },
      ),
    ).rejects.toThrow();
  });

  it("drops requirements with invalid line numbers", async () => {
    const result = await runAnalysis(
      { adText: "Software Developer\nRequired: Java" },
      {
        provider: new TwoPassFakeProvider(
          { ...validStructure, title: "Software Developer" },
          { mustHave: [{ text: "Java", line: 99 }], niceToHave: [] },
        ),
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
    const emptyStructure = {
      ...validStructure,
      employer: null,
      title: null,
      location: null,
    };
    const result = await runAnalysis(
      { adText: "Software Developer" },
      {
        provider: new TwoPassFakeProvider(
          emptyStructure,
          { mustHave: [{ text: "React", line: 1 }], niceToHave: [] },
        ),
        profileFacts,
        gateConfig,
        culture: DEFAULT_CULTURE_PREFERENCES,
      },
    );
    expect(result.verdict).toBeDefined();
    expect(result.extracted.title).toBeNull();
  });
});
