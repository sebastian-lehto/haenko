import { describe, expect, it } from "vitest";

import { normalizeExtraction, isEmptyExtraction } from "./extract";
import type { ExtractedAd } from "./types";
import type { AiProvider, AiProviderRequest } from "../ai/provider";
import { ProviderFailure } from "../ai/provider";

describe("normalizeExtraction", () => {
  it("defaults missing optional fields", () => {
    const result = normalizeExtraction({ title: "Dev" });
    expect(result.extracted.title).toBe("Dev");
    expect(result.extracted.employer).toBeNull();
    expect(result.extracted.arrangement).toBe("unclear");
    expect(result.extracted.mustHave).toEqual([]);
    expect(result.extracted.niceToHave).toEqual([]);
    expect(result.droppedRequirements).toBe(0);
  });

  it("coerces invalid enums to unclear", () => {
    const result = normalizeExtraction({
      arrangement: "somestate",
      seniority: "senior",
      roleType: "whatever",
    });
    expect(result.extracted.arrangement).toBe("unclear");
    expect(result.extracted.seniority).toBe("senior");
    expect(result.extracted.roleType).toBe("unclear");
  });

  it("drops requirements without evidence", () => {
    const result = normalizeExtraction({
      mustHave: [
        { text: "React", evidence: { line: 1, quote: "React" } },
        { text: "Node" },
        { text: "" },
      ],
    });
    expect(result.extracted.mustHave).toHaveLength(1);
    expect(result.extracted.mustHave[0]?.text).toBe("React");
    expect(result.droppedRequirements).toBe(2);
  });

  it("returns empty extraction for non-object input", () => {
    const result = normalizeExtraction("not an object");
    expect(result.extracted.mustHave).toEqual([]);
    expect(result.extracted.title).toBeNull();
  });

  it("detects empty extraction", () => {
    const empty = {
      employer: null,
      title: null,
      location: null,
      arrangement: "unclear",
      seniority: "unclear",
      roleType: "unclear",
      mustHave: [],
      niceToHave: [],
      technologies: [],
      languages: [],
      applicationLanguage: "unclear",
      redFlags: [],
    } as ExtractedAd;
    expect(isEmptyExtraction(empty)).toBe(true);
  });

  it("detects non-empty extraction", () => {
    const notEmpty = {
      employer: null,
      title: "Junior Developer",
      location: null,
      arrangement: "unclear",
      seniority: "unclear",
      roleType: "unclear",
      mustHave: [],
      niceToHave: [],
      technologies: [],
      languages: [],
      applicationLanguage: "unclear",
      redFlags: [],
    } as ExtractedAd;
    expect(isEmptyExtraction(notEmpty)).toBe(false);
  });
});

class FlakyProvider implements AiProvider {
  private attempts = 0;
  constructor(private readonly first: unknown, private readonly second: unknown) {}

  async generateJson<T>(_request: AiProviderRequest<T>): Promise<T> {
    this.attempts += 1;
    if (this.attempts === 1) {
      throw new ProviderFailure("MALFORMED_OUTPUT", "first attempt rejected");
    }
    return this.second as T;
  }
}

class EmptyThenValidProvider implements AiProvider {
  private attempts = 0;
  async generateJson<T>(_request: AiProviderRequest<T>): Promise<T> {
    this.attempts += 1;
    if (this.attempts === 1) {
      return {} as T;
    }
    return {
      title: "Dev",
      mustHave: [{ text: "React", evidence: { line: 1, quote: "React" } }],
    } as T;
  }
}

describe("extractAd retry", () => {
  it("retries once with feedback and returns normalized result", async () => {
    const { extractAd } = await import("./extract");
    const provider = new FlakyProvider(
      null,
      {
        title: "Dev",
        mustHave: [{ text: "React", evidence: { line: 1, quote: "React" } }],
      },
    );

    const result = await extractAd(provider, "prompt");
    expect(result.title).toBe("Dev");
    expect(result.mustHave).toHaveLength(1);
  });

  it("retries on empty extraction and returns valid result", async () => {
    const { extractAd } = await import("./extract");
    const provider = new EmptyThenValidProvider();
    const result = await extractAd(provider, "prompt");
    expect(result.title).toBe("Dev");
  });

  it("throws when extraction stays empty after retries", async () => {
    const { extractAd } = await import("./extract");
    const provider = new EmptyThenValidProvider();
    // Force both attempts to return empty by not overriding - actually EmptyThenValidProvider returns valid on 2nd.
    // Use a provider that always returns empty:
    class AlwaysEmptyProvider implements AiProvider {
      async generateJson<T>(_request: AiProviderRequest<T>): Promise<T> {
        return {} as T;
      }
    }
    await expect(
      extractAd(new AlwaysEmptyProvider(), "prompt"),
    ).rejects.toBeInstanceOf(ProviderFailure);
  });
});
