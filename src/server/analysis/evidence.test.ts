import { describe, expect, it } from "vitest";

import { checkEvidence, requireValidEvidence } from "./evidence";

describe("checkEvidence", () => {
  const lines = ["React ja TypeScript", "Git-versionhallinta", "Helsinki"];

  it("accepts a valid quote on an existing line", () => {
    const result = checkEvidence({ line: 1, quote: "React" }, lines);
    expect(result.valid).toBe(true);
    expect(result.lineText).toBe("React ja TypeScript");
  });

  it("rejects a quote not on the line", () => {
    const result = checkEvidence({ line: 1, quote: "Helsinki" }, lines);
    expect(result.valid).toBe(false);
  });

  it("rejects a line that does not exist", () => {
    const result = checkEvidence({ line: 99, quote: "React" }, lines);
    expect(result.valid).toBe(false);
    expect(result.lineText).toBeNull();
  });
});

describe("requireValidEvidence", () => {
  const lines = ["React ja TypeScript"];

  it("passes when all evidence is valid", () => {
    const checked = [checkEvidence({ line: 1, quote: "React" }, lines)];
    expect(requireValidEvidence(checked).allValid).toBe(true);
  });

  it("fails when any evidence is invalid", () => {
    const checked = [
      checkEvidence({ line: 1, quote: "React" }, lines),
      checkEvidence({ line: 1, quote: "Java" }, lines),
    ];
    const result = requireValidEvidence(checked);
    expect(result.allValid).toBe(false);
    expect(result.invalid).toHaveLength(1);
  });
});
