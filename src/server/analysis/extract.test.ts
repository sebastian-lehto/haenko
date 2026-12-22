import { describe, expect, it } from "vitest";

import {
  combineExtraction,
  extractAd,
  extractRequirements,
  extractStructure,
  isEmptyRequirements,
  isEmptyStructure,
  normalizeRequirements,
  normalizeStructure,
  requirementsRequestSchema,
  structureRequestSchema,
  type StructureExtraction,
} from "./extract";
import type { AiProvider, AiProviderRequest } from "../ai/provider";
import { ProviderFailure } from "../ai/provider";

describe("normalizeStructure", () => {
  it("defaults missing optional fields", () => {
    const result = normalizeStructure({ title: "Dev" });
    expect(result.title).toBe("Dev");
    expect(result.employer).toBeNull();
    expect(result.arrangement).toBe("unclear");
    expect(result.technologies).toEqual([]);
    expect(result.redFlags).toEqual([]);
  });

  it("coerces invalid enums to unclear", () => {
    const result = normalizeStructure({
      arrangement: "somestate",
      seniority: "senior",
      roleType: "whatever",
    });
    expect((result as StructureExtraction).arrangement).toBe("unclear");
    expect((result as StructureExtraction).seniority).toBe("senior");
    expect((result as StructureExtraction).roleType).toBe("unclear");
  });

  it("returns empty structure for non-object input", () => {
    const result = normalizeStructure("not an object");
    expect(result.title).toBeNull();
    expect(result.technologies).toEqual([]);
  });
});

describe("model output schemas", () => {
  it("accepts omitted optional structure fields and strips extras", () => {
    expect(
      structureRequestSchema.parse({ title: "Developer", employer: null, extra: "ignored" }),
    ).toEqual({ title: "Developer", employer: null });
    expect(normalizeStructure({ title: "Developer" }).arrangement).toBe("unclear");
  });

  it("normalizes a single string in a simple string-list field", () => {
    expect(
      structureRequestSchema.parse({
        technologies: "React",
        languages: "English",
        redFlags: "Unpaid trial task",
      }),
    ).toEqual({
      technologies: "React",
      languages: "English",
      redFlags: "Unpaid trial task",
    });
    expect(normalizeStructure({ technologies: "React" }).technologies).toEqual([
      "React",
    ]);
  });

  it("requires both requirement arrays and strips item extras", () => {
    expect(
      requirementsRequestSchema.parse({
        mustHave: [{ text: "React", line: 2, confidence: 0.9 }],
        niceToHave: [],
      }),
    ).toEqual({
      mustHave: [{ text: "React", line: 2 }],
      niceToHave: [],
    });
    expect(normalizeRequirements({ mustHave: [{ text: "React", line: 2 }] })).toEqual({
      mustHave: [{ text: "React", line: 2 }],
      niceToHave: [],
    });
  });

  it("requires both requirement categories to be arrays", () => {
    expect(requirementsRequestSchema.safeParse({ mustHave: null }).success).toBe(false);
    expect(requirementsRequestSchema.safeParse({ mustHave: [], niceToHave: null }).success)
      .toBe(false);
    expect(requirementsRequestSchema.parse({ mustHave: [], niceToHave: [] })).toEqual({
      mustHave: [],
      niceToHave: [],
    });
  });
});

describe("normalizeRequirements", () => {
  it("keeps valid requirements with text and line", () => {
    const result = normalizeRequirements({
      mustHave: [
        { text: "React", line: 5 },
        { text: "", line: 6 },
        { text: "Node", line: "not-a-number" },
        { text: "Java", line: 7 },
      ],
    });
    expect(result.mustHave).toEqual([
      { text: "React", line: 5 },
      { text: "Java", line: 7 },
    ]);
  });

  it("returns empty for non-object input", () => {
    const result = normalizeRequirements("not an object");
    expect(result.mustHave).toEqual([]);
    expect(result.niceToHave).toEqual([]);
  });

  it("drops colon-terminated technology list introductions", () => {
    expect(
      normalizeRequirements({
        mustHave: [
          { text: "Familiarity with many of the following technologies:", line: 4 },
          { text: "React", line: 5 },
        ],
        niceToHave: [],
      }).mustHave,
    ).toEqual([{ text: "React", line: 5 }]);
  });
});

describe("isEmptyStructure", () => {
  it("detects empty structure", () => {
    const empty: StructureExtraction = {
      employer: null,
      title: null,
      location: null,
      arrangement: "unclear",
      seniority: "unclear",
      roleType: "unclear",
      technologies: [],
      languages: [],
      applicationLanguage: "unclear",
      redFlags: [],
    };
    expect(isEmptyStructure(empty)).toBe(true);
  });

  it("detects non-empty structure", () => {
    const notEmpty: StructureExtraction = {
      employer: null,
      title: "Junior Developer",
      location: null,
      arrangement: "unclear",
      seniority: "unclear",
      roleType: "unclear",
      technologies: [],
      languages: [],
      applicationLanguage: "unclear",
      redFlags: [],
    };
    expect(isEmptyStructure(notEmpty)).toBe(false);
  });
});

describe("isEmptyRequirements", () => {
  it("detects empty requirements", () => {
    expect(isEmptyRequirements({ mustHave: [], niceToHave: [] })).toBe(true);
  });

  it("detects non-empty requirements", () => {
    expect(
      isEmptyRequirements({
        mustHave: [{ text: "React", line: 1 }],
        niceToHave: [],
      }),
    ).toBe(false);
  });
});

describe("combineExtraction", () => {
  const lines = [
    "Junior Fullstack Developer",
    "Helsinki",
    "2+ years of work experience in fullstack development",
    "Working skills in React.js",
  ];

  it("combines structure and requirements with server-side evidence", () => {
    const structure: StructureExtraction = {
      employer: null,
      title: "Junior Fullstack Developer",
      location: "Helsinki",
      arrangement: "hybrid",
      seniority: "junior",
      roleType: "software",
      technologies: ["React"],
      languages: ["Finnish", "English"],
      applicationLanguage: "en",
      redFlags: [],
    };

    const requirements = {
      mustHave: [
        { text: "React.js", line: 4 },
        { text: "2+ years experience", line: 3 },
      ],
      niceToHave: [],
    };

    const result = combineExtraction(structure, requirements, lines);

    expect(result.title).toBe("Junior Fullstack Developer");
    expect(result.location).toBe("Helsinki");
    expect(result.mustHave).toHaveLength(2);

    const reactReq = result.mustHave.find((r) => r.text === "React.js");
    expect(reactReq?.evidence).toEqual({ line: 4, quote: "Working skills in React.js" });

    const yearsReq = result.mustHave.find((r) => r.text === "2+ years experience");
    expect(yearsReq?.evidence).toEqual({ line: 3, quote: "2+ years of work experience in fullstack development" });
  });

  it("rejects requirements with invalid line numbers", () => {
    const structure: StructureExtraction = {
      employer: null,
      title: "Dev",
      location: null,
      arrangement: "unclear",
      seniority: "unclear",
      roleType: "unclear",
      technologies: [],
      languages: [],
      applicationLanguage: "unclear",
      redFlags: [],
    };

    const requirements = {
      mustHave: [{ text: "Missing", line: 999 }],
      niceToHave: [],
    };

    expect(() => combineExtraction(structure, requirements, lines)).toThrow(
      "Workers AI referenced a missing or blank advertisement line.",
    );
  });
});

class FlakyProvider implements AiProvider {
  private attempts = 0;
  readonly requests: AiProviderRequest<unknown>[] = [];
  constructor(private readonly first: unknown, private readonly second: unknown) {}

  async generateJson<T>(request: AiProviderRequest<T>): Promise<T> {
    this.requests.push(request as AiProviderRequest<unknown>);
    this.attempts += 1;
    if (this.attempts === 1) {
      throw new ProviderFailure(
        "MALFORMED_OUTPUT",
        "Extraction returned no usable fields.",
      );
    }
    return this.second as T;
  }
}

class MalformedProvider implements AiProvider {
  calls = 0;

  async generateJson<T>(): Promise<T> {
    this.calls += 1;
    const failure = new ProviderFailure(
      "MALFORMED_OUTPUT",
      "Workers AI returned output that did not match the required schema. Raw response: {\"mustHave\":[",
    );
    throw failure;
  }
}

class StructureThenRequirementsProvider implements AiProvider {
  private calls = 0;
  constructor(
    private readonly structure: unknown,
    private readonly requirements: unknown,
  ) {}

  async generateJson<T>(): Promise<T> {
    this.calls += 1;
    if (this.calls === 1) {
      return this.structure as T;
    }
    return this.requirements as T;
  }
}

describe("extractStructure retry", () => {
  it("retries once with feedback and returns normalized result", async () => {
    const provider = new FlakyProvider(
      null,
      { title: "Dev", technologies: ["React"] },
    );

    const result = await extractStructure(provider, "prompt");
    expect(result.title).toBe("Dev");
    expect(result.technologies).toEqual(["React"]);
    expect(provider.requests).toHaveLength(2);
    expect(provider.requests[1]?.prompt).toContain(
      "The previous extraction returned no usable fields",
    );
  });

  it("does not retry malformed output", async () => {
    const provider = new MalformedProvider();

    await expect(extractStructure(provider, "prompt")).rejects.toMatchObject({
      code: "MALFORMED_OUTPUT",
    });
    expect(provider.calls).toBe(1);
  });

  it("throws when structure stays empty after retries", async () => {
    class AlwaysEmptyProvider implements AiProvider {
      async generateJson<T>(): Promise<T> {
        return {} as T;
      }
    }
    await expect(
      extractStructure(new AlwaysEmptyProvider(), "prompt"),
    ).rejects.toBeInstanceOf(ProviderFailure);
  });
});

describe("extractRequirements retry", () => {
  it("retries once with feedback and returns normalized result", async () => {
    const provider = new FlakyProvider(
      null,
      { mustHave: [{ text: "React", line: 1 }] },
    );

    const result = await extractRequirements(provider, "prompt");
    expect(result.mustHave).toEqual([{ text: "React", line: 1 }]);
    expect(provider.requests.map((request) => request.maxTokens)).toEqual([
      1024,
      1024,
    ]);
  });

  it("does not retry a requirements schema mismatch", async () => {
    class SchemaMismatchProvider implements AiProvider {
      calls = 0;

      async generateJson<T>(): Promise<T> {
        this.calls += 1;
        throw new ProviderFailure(
          "MALFORMED_OUTPUT",
          "Workers AI returned output that did not match the required schema.",
          undefined,
          { stage: "output_schema", operation: "job_ad_requirements" },
        );
      }
    }

    const provider = new SchemaMismatchProvider();
    await expect(extractRequirements(provider, "numbered ad")).rejects.toMatchObject({
      stage: "output_schema",
      operation: "job_ad_requirements",
    });
    expect(provider.calls).toBe(1);
  });

  it("throws when requirements stay empty after retries", async () => {
    class AlwaysEmptyProvider implements AiProvider {
      async generateJson<T>(): Promise<T> {
        return {} as T;
      }
    }
    await expect(
      extractRequirements(new AlwaysEmptyProvider(), "prompt"),
    ).rejects.toBeInstanceOf(ProviderFailure);
  });
});

describe("extractAd two-pass", () => {
  it("combines structure and requirements into a full extraction", async () => {
    const provider = new StructureThenRequirementsProvider(
      {
        title: "Junior Developer",
        location: "Helsinki",
        seniority: "junior",
        roleType: "software",
      },
      {
        mustHave: [{ text: "React", line: 2 }],
        niceToHave: [],
      },
    );

    const lines = ["Junior Developer", "React skills required", "Helsinki"];
    const result = await extractAd(
      provider,
      "structure prompt",
      "requirements prompt",
      lines,
    );

    expect(result.title).toBe("Junior Developer");
    expect(result.location).toBe("Helsinki");
    expect(result.mustHave).toHaveLength(1);
    expect(result.mustHave[0]?.evidence).toEqual({
      line: 2,
      quote: "React skills required",
    });
  });
});
