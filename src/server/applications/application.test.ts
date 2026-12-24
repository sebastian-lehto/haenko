import { describe, expect, it } from "vitest";
import { createApplicationSchema, updateApplicationSchema } from "./application";

const analysis = {
  extracted: {
    employer: "Example Oy",
    title: "Junior Developer",
    location: "Helsinki",
    arrangement: "hybrid",
    seniority: "junior",
    roleType: "software",
    mustHave: [],
    niceToHave: [],
    technologies: ["TypeScript"],
    languages: ["English"],
    applicationLanguage: "en",
    redFlags: [],
  },
  gates: [],
  scoring: { mustHaveCoverage: 1, niceToHaveCoverage: 1, score: 100, matchedRequirements: [] },
  verdict: "apply",
  atsKeywords: [],
};

describe("saved application input", () => {
  it("accepts an optional URL and cover letter", () => {
    const parsed = createApplicationSchema.parse({
      displayTitle: "Junior Developer",
      jobAdUrl: "",
      advertisementText: "Advertisement text",
      analysis,
    });
    expect(parsed.jobAdUrl).toBeNull();
    expect(parsed.coverLetter).toBeNull();
    expect(parsed.analysis.atsKeywords).toEqual([]);
  });

  it("rejects unsafe URLs", () => {
    const parsed = updateApplicationSchema.safeParse({
      displayTitle: "Junior Developer",
      jobAdUrl: "javascript:alert(1)",
    });
    expect(parsed.success).toBe(false);
  });

  it("bounds ad text and editable content", () => {
    const parsed = createApplicationSchema.safeParse({
      displayTitle: "Junior Developer",
      advertisementText: "x".repeat(30_001),
      analysis,
    });
    expect(parsed.success).toBe(false);
  });
});
