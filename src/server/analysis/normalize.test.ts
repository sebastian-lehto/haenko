import { describe, expect, it } from "vitest";

import { normalizeAd, validateAgainstInput } from "./normalize";

describe("normalizeAd", () => {
  it("normalizes line endings and trims trailing whitespace", () => {
    const result = normalizeAd("React\nTypeScript   \n\nNode.js");
    expect(result.lines).toEqual(["React", "TypeScript", "", "Node.js"]);
    expect(result.lineCount).toBe(4);
  });

  it("removes control characters", () => {
    const result = normalizeAd("React\u0000TypeScript");
    expect(result.text).not.toContain("\u0000");
  });

  it("redacts emails, phones and urls", () => {
    const result = normalizeAd(
      "Contact me at seba@example.com or +358 50 1234567. See https://example.com.",
    );
    expect(result.redacted).toBe(true);
    expect(result.text).not.toContain("seba@example.com");
    expect(result.text).not.toContain("+358 50 1234567");
    expect(result.text).not.toContain("https://example.com");
    expect(result.text).toContain("[email redacted]");
    expect(result.text).toContain("[phone redacted]");
    expect(result.text).toContain("[url redacted]");
  });

  it("detects likely multiple ads", () => {
    const result = normalizeAd(
      "Frontend Developer\nRequired: React\nLocation: Helsinki\n\nAdvertisement 2\nBackend Developer\nRequired: Node\nLocation: Tampere",
    );
    expect(result.multiAdLikely).toBe(true);
  });

  it("rejects empty input", () => {
    expect(() => normalizeAd("")).toThrow();
  });
});

describe("validateAgainstInput", () => {
  it("accepts a normal ad", () => {
    const normalized = normalizeAd("Software Developer\nRequired: React\nHelsinki");
    expect(validateAgainstInput(normalized).valid).toBe(true);
  });

  it("rejects banner-dominated input", () => {
    const normalized = normalizeAd(
      "Cookie settings | Accept all\nPrivacy | Careers\nCookie settings | Accept all",
    );
    const result = validateAgainstInput(normalized);
    expect(result.valid).toBe(false);
    expect(result.reason).toBeDefined();
  });
});
