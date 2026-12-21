import "server-only";

import type {
  ExtractedAd,
  GateConfig,
  GateConfigMap,
  GateResult,
  GateType,
  ProfileFactRef,
} from "./types";
import { normalizeText } from "./scoring";

const DEFAULT_TARGET_CITIES = ["Helsinki", "Espoo", "Vantaa"];

export interface GateInputs {
  ad: ExtractedAd;
  profileFacts: ProfileFactRef[];
  gateConfig: GateConfigMap;
  sourceLines?: string[];
}

export function evaluateAllGates(inputs: GateInputs): GateResult[] {
  const { ad, profileFacts, gateConfig, sourceLines = [] } = inputs;

  return [
    evaluateLocationGate(ad, gateConfig.location, sourceLines),
    evaluateSeniorityGate(ad, gateConfig.seniority, sourceLines),
    evaluateRoleTypeGate(ad, gateConfig.roleType, sourceLines),
    evaluateProfessionalExperienceGate(
      ad,
      profileFacts,
      gateConfig.professionalExperience,
    ),
    evaluateLanguageGate(ad, profileFacts, gateConfig.language, sourceLines),
  ];
}

function findEvidence(lines: string[], text: string | null): { line: number; quote: string } | null {
  if (!text) return null;
  const target = normalizeText(text);
  const index = lines.findIndex((line) => normalizeText(line).includes(target));
  if (index < 0) return null;
  const source = lines[index] ?? "";
  const exact = source.toLowerCase().indexOf(text.toLowerCase());
  return exact >= 0
    ? { line: index + 1, quote: source.slice(exact, exact + text.length) }
    : null;
}

function evaluateLocationGate(
  ad: ExtractedAd,
  config: GateConfig,
  lines: string[],
): GateResult {
  if (!config.enabled) {
    return gateResult("location", config, "none", null, "Location gate disabled.");
  }

  const location = (ad.location ?? "").toLowerCase();
  const arrangement = ad.arrangement;
  const configuredCities = config.values.targetCities;
  const targetCities = Array.isArray(configuredCities)
    ? configuredCities.filter((city): city is string => typeof city === "string")
    : DEFAULT_TARGET_CITIES;
  const targetHit = targetCities.some((city) =>
    location.includes(city.toLowerCase()),
  );
  const remoteFinland =
    arrangement === "remote" &&
    (location.includes("suomi") ||
      location.includes("finland") ||
      location === "");

  const onsiteTarget = targetHit && (arrangement === "onsite" || arrangement === "hybrid");

  if (onsiteTarget || remoteFinland) {
    return gateResult("location", config, "none", null, "Location acceptable.");
  }

  if (arrangement === "remote" && !remoteFinland) {
    return gateResult(
      "location",
      config,
      "warning",
      findEvidence(lines, ad.location),
      "Fully remote role; country not clearly Finland.",
    );
  }

  if (targetHit && arrangement === "unclear") {
    return gateResult(
      "location",
      config,
      "warning",
      findEvidence(lines, ad.location),
      "Target city but work arrangement unclear.",
    );
  }

  if (arrangement === "onsite" && !targetHit) {
    return gateResult(
      "location",
      config,
      config.mode === "hard_reject" ? "hardReject" : "warning",
      findEvidence(lines, ad.location),
      "On-site role outside Helsinki/Espoo/Vantaa.",
    );
  }

  return gateResult(
    "location",
    config,
    "warning",
    findEvidence(lines, ad.location),
    "Location or arrangement unclear.",
  );
}

function evaluateSeniorityGate(
  ad: ExtractedAd,
  config: GateConfig,
  lines: string[],
): GateResult {
  if (!config.enabled) {
    return gateResult("seniority", config, "none", null, "Seniority gate disabled.");
  }

  if (ad.seniority === "lead" || ad.seniority === "senior") {
    return gateResult(
      "seniority",
      config,
      config.mode === "hard_reject" ? "hardReject" : "warning",
      findEvidence(lines, ad.title),
      `Clearly ${ad.seniority} role; owner has no paid software-developer employment.`,
    );
  }

  if (ad.seniority === "unclear") {
    return gateResult(
      "seniority",
      config,
      "warning",
      findEvidence(lines, ad.title),
      "Seniority not stated; treat as warning.",
    );
  }

  return gateResult("seniority", config, "none", null, "Seniority acceptable.");
}

function evaluateRoleTypeGate(
  ad: ExtractedAd,
  config: GateConfig,
  lines: string[],
): GateResult {
  if (!config.enabled) {
    return gateResult("roleType", config, "none", null, "Role type gate disabled.");
  }

  if (ad.roleType === "non-software") {
    return gateResult(
      "roleType",
      config,
      config.mode === "hard_reject" ? "hardReject" : "warning",
      findEvidence(lines, ad.title),
      "Non-software development role.",
    );
  }

  if (ad.roleType === "unclear") {
    return gateResult(
      "roleType",
      config,
      "warning",
      findEvidence(lines, ad.title),
      "Role type unclear.",
    );
  }

  return gateResult("roleType", config, "none", null, "Software role.");
}

function evaluateProfessionalExperienceGate(
  ad: ExtractedAd,
  profileFacts: ProfileFactRef[],
  config: GateConfig,
): GateResult {
  if (!config.enabled) {
    return gateResult(
      "professionalExperience",
      config,
      "none",
      ad.mustHave.find((r) => /5\s*\+?\s*vuotta|5\s*\+\s*years|at least 5|viisi\s*vuotta/i.test(r.text))?.evidence ?? null,
      "Professional experience gate disabled.",
    );
  }

  const hasPaidSoftware = profileFacts.some(
    (fact) =>
      fact.experienceType === "paid_software" && fact.approval === "approved",
  );

  const wants5Plus =
    /5\s*\+?\s*vuotta|5\s*\+\s*years|at least 5|viisi\s*vuotta/i.test(
      ad.mustHave.map((r) => r.text).join(" "),
    ) ||
    ad.mustHave.some((r) => /5\s*\+?\s*vuotta|5\s*\+\s*years|at least 5/i.test(r.text));

  const wants3To4 =
    /3\s*[–-]\s*4|3.?4|3 to 4|kolme.*neljä/i.test(
      ad.mustHave.map((r) => r.text).join(" "),
    ) ||
    ad.mustHave.some((r) => /3\s*[–-]\s*4|3 to 4/i.test(r.text));

  if (wants5Plus && !hasPaidSoftware) {
    return gateResult(
      "professionalExperience",
      config,
      config.mode === "hard_reject" ? "hardReject" : "warning",
      ad.mustHave.find((r) => /3\s*[–-]\s*4|3 to 4|kolme.*neljä/i.test(r.text))?.evidence ?? null,
      "Mandatory 5+ years professional software development; owner has none.",
    );
  }

  if (wants3To4 && !hasPaidSoftware) {
    return gateResult(
      "professionalExperience",
      config,
      "warning",
      null,
      "Mandatory 3–4 years professional experience; owner has project/studies only.",
    );
  }

  return gateResult(
    "professionalExperience",
    config,
    "none",
    null,
    "Professional experience requirement acceptable or absent.",
  );
}

function evaluateLanguageGate(
  ad: ExtractedAd,
  profileFacts: ProfileFactRef[],
  config: GateConfig,
  lines: string[],
): GateResult {
  if (!config.enabled) {
    return gateResult("language", config, "none", null, "Language gate disabled.");
  }

  const ownerLanguages = profileFacts
    .filter((fact) => fact.category === "languages" && fact.approval === "approved")
    .map((fact) => fact.textFi.toLowerCase());

  const requiredLanguages = ad.mustHave.filter((requirement) =>
    /suomi|finnish|englanti|english|ruotsi|swedish/i.test(requirement.text),
  );

  for (const requirement of requiredLanguages) {
    const requiredLower = requirement.text.toLowerCase();
    const supported = ownerLanguages.some((owner) =>
      requiredLower.includes("finnish") ||
      requiredLower.includes("suomi")
        ? owner.includes("finnish") || owner.includes("suomi")
        : requiredLower.includes("english") || requiredLower.includes("englanti")
          ? owner.includes("english") || owner.includes("englanti")
          : requiredLower.includes("swedish") || requiredLower.includes("ruotsi")
            ? owner.includes("swedish") || owner.includes("ruotsi")
            : false,
    );

    if (!supported) {
      return gateResult(
        "language",
        config,
        config.mode === "hard_reject" ? "hardReject" : "warning",
        requirement.evidence ?? findEvidence(lines, requirement.text),
        `Mandatory language not clearly held: ${requirement.text}.`,
      );
    }
  }

  return gateResult(
    "language",
    config,
    "none",
    null,
    "Language requirements met or none stated.",
  );
}

function gateResult(
  type: GateType,
  config: GateConfig,
  outcome: GateResult["outcome"],
  evidence: GateResult["evidence"],
  detail: string,
): GateResult {
  return {
    type,
    enabled: config.enabled,
    mode: config.mode,
    outcome,
    evidence,
    detail,
  };
}
