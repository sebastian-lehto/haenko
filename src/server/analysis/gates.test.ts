import { describe, expect, it } from "vitest";

import { evaluateAllGates } from "./gates";
import type { ExtractedAd, GateConfig } from "./types";

const enabledHard: GateConfig = { enabled: true, mode: "hard_reject", values: {} };
const enabledWarn: GateConfig = { enabled: true, mode: "warning", values: {} };
const disabled: GateConfig = { enabled: false, mode: "warning", values: {} };

const baseAd: ExtractedAd = {
  employer: null,
  title: "Software Developer",
  location: "Helsinki",
  arrangement: "hybrid",
  seniority: "mid",
  roleType: "software",
  mustHave: [],
  niceToHave: [],
  technologies: [],
  languages: [],
  applicationLanguage: "unclear",
  redFlags: [],
};

const profileFacts: never[] = [];

function adWith(overrides: Partial<ExtractedAd>): ExtractedAd {
  return { ...baseAd, ...overrides };
}

describe("evaluateAllGates", () => {
  it("passes an acceptable on-site target-city role", () => {
    const results = evaluateAllGates({
      ad: adWith({ location: "Helsinki", arrangement: "onsite" }),
      profileFacts,
      gateConfig: {
        location: enabledHard,
        seniority: disabled,
        roleType: disabled,
        professionalExperience: disabled,
        language: disabled,
      },
    });
    const location = results.find((r) => r.type === "location");
    expect(location?.outcome).toBe("none");
  });

  it("never emits empty-quote evidence", () => {
    const results = evaluateAllGates({
      ad: adWith({ location: null, title: null, arrangement: "onsite" }),
      profileFacts,
      gateConfig: {
        location: enabledHard,
        seniority: disabled,
        roleType: disabled,
        professionalExperience: enabledHard,
        language: disabled,
      },
    });
    for (const result of results) {
      if (result.evidence !== null) {
        expect(result.evidence.quote.length).toBeGreaterThan(0);
      }
    }
  });

  it("hard-rejects an on-site role outside target cities", () => {
    const results = evaluateAllGates({
      ad: adWith({ location: "Tampere", arrangement: "onsite" }),
      profileFacts,
      gateConfig: {
        location: enabledHard,
        seniority: disabled,
        roleType: disabled,
        professionalExperience: disabled,
        language: disabled,
      },
    });
    const location = results.find((r) => r.type === "location");
    expect(location?.outcome).toBe("hardReject");
  });

  it("hard-rejects a senior/lead role", () => {
    const results = evaluateAllGates({
      ad: adWith({ seniority: "lead" }),
      profileFacts,
      gateConfig: {
        location: disabled,
        seniority: enabledHard,
        roleType: disabled,
        professionalExperience: disabled,
        language: disabled,
      },
    });
    const seniority = results.find((r) => r.type === "seniority");
    expect(seniority?.outcome).toBe("hardReject");
  });

  it("hard-rejects a non-software role", () => {
    const results = evaluateAllGates({
      ad: adWith({ roleType: "non-software" }),
      profileFacts,
      gateConfig: {
        location: disabled,
        seniority: disabled,
        roleType: enabledHard,
        professionalExperience: disabled,
        language: disabled,
      },
    });
    const roleType = results.find((r) => r.type === "roleType");
    expect(roleType?.outcome).toBe("hardReject");
  });

  it("hard-rejects mandatory 5+ years without paid software experience", () => {
    const results = evaluateAllGates({
      ad: adWith({ mustHave: [{ text: "5+ years of professional software development", category: "must-have", evidence: { line: 1, quote: "5+ years" } }] }),
      profileFacts,
      gateConfig: {
        location: disabled,
        seniority: disabled,
        roleType: disabled,
        professionalExperience: enabledHard,
        language: disabled,
      },
    });
    const gate = results.find((r) => r.type === "professionalExperience");
    expect(gate?.outcome).toBe("hardReject");
  });

  it("disables gates return none", () => {
    const results = evaluateAllGates({
      ad: baseAd,
      profileFacts,
      gateConfig: {
        location: disabled,
        seniority: disabled,
        roleType: disabled,
        professionalExperience: disabled,
        language: disabled,
      },
    });
    for (const result of results) {
      expect(result.outcome).toBe("none");
      expect(result.enabled).toBe(false);
    }
  });
});
