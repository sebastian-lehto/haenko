import "server-only";

import type {
  ExtractedAd,
  GateConfig,
  GateConfigMap,
  GateResult,
  GateType,
  ProfileFactRef,
} from "./types";

const TARGET_CITIES = ["Helsinki", "Espoo", "Vantaa"];

function evidenceOrNull(line: number, quote: string): { line: number; quote: string } | null {
  return quote.length > 0 ? { line, quote } : null;
}

export interface GateInputs {
  ad: ExtractedAd;
  profileFacts: ProfileFactRef[];
  gateConfig: GateConfigMap;
}

export function evaluateAllGates(inputs: GateInputs): GateResult[] {
  const { ad, profileFacts, gateConfig } = inputs;

  return [
    evaluateLocationGate(ad, gateConfig.location),
    evaluateSeniorityGate(ad, gateConfig.seniority),
    evaluateRoleTypeGate(ad, gateConfig.roleType),
    evaluateProfessionalExperienceGate(
      ad,
      profileFacts,
      gateConfig.professionalExperience,
    ),
    evaluateLanguageGate(ad, profileFacts, gateConfig.language),
  ];
}

function evaluateLocationGate(
  ad: ExtractedAd,
  config: GateConfig,
): GateResult {
  if (!config.enabled) {
    return gateResult("location", config, "none", null, "Location gate disabled.");
  }

  const location = (ad.location ?? "").toLowerCase();
  const arrangement = ad.arrangement;
  const targetHit = TARGET_CITIES.some((city) =>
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
      evidenceOrNull(1, ad.location ?? ""),
      "Fully remote role; country not clearly Finland.",
    );
  }

  if (targetHit && arrangement === "unclear") {
    return gateResult(
      "location",
      config,
      "warning",
      evidenceOrNull(1, ad.location ?? ""),
      "Target city but work arrangement unclear.",
    );
  }

  if (arrangement === "onsite" && !targetHit) {
    return gateResult(
      "location",
      config,
      "hardReject",
      evidenceOrNull(1, ad.location ?? ""),
      "On-site role outside Helsinki/Espoo/Vantaa.",
    );
  }

  return gateResult(
    "location",
    config,
    "warning",
    evidenceOrNull(1, ad.location ?? ""),
    "Location or arrangement unclear.",
  );
}

function evaluateSeniorityGate(
  ad: ExtractedAd,
  config: GateConfig,
): GateResult {
  if (!config.enabled) {
    return gateResult("seniority", config, "none", null, "Seniority gate disabled.");
  }

  if (ad.seniority === "lead" || ad.seniority === "senior") {
    return gateResult(
      "seniority",
      config,
      config.mode === "hard_reject" ? "hardReject" : "warning",
      evidenceOrNull(1, ad.title ?? ""),
      `Clearly ${ad.seniority} role; owner has no paid software-developer employment.`,
    );
  }

  if (ad.seniority === "unclear") {
    return gateResult(
      "seniority",
      config,
      "warning",
      evidenceOrNull(1, ad.title ?? ""),
      "Seniority not stated; treat as warning.",
    );
  }

  return gateResult("seniority", config, "none", null, "Seniority acceptable.");
}

function evaluateRoleTypeGate(
  ad: ExtractedAd,
  config: GateConfig,
): GateResult {
  if (!config.enabled) {
    return gateResult("roleType", config, "none", null, "Role type gate disabled.");
  }

  if (ad.roleType === "non-software") {
    return gateResult(
      "roleType",
      config,
      "hardReject",
      evidenceOrNull(1, ad.title ?? ""),
      "Non-software development role.",
    );
  }

  if (ad.roleType === "unclear") {
    return gateResult(
      "roleType",
      config,
      "warning",
      evidenceOrNull(1, ad.title ?? ""),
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
      null,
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
      null,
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
): GateResult {
  if (!config.enabled) {
    return gateResult("language", config, "none", null, "Language gate disabled.");
  }

  const ownerLanguages = profileFacts
    .filter((fact) => fact.category === "languages" && fact.approval === "approved")
    .map((fact) => fact.textFi.toLowerCase());

  const requiredLanguages = ad.languages.filter((lang) =>
    /suomi|finnish|englanti|english|ruotsi|swedish/i.test(lang),
  );

  for (const required of requiredLanguages) {
    const requiredLower = required.toLowerCase();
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
        "hardReject",
        { line: 1, quote: required },
        `Mandatory language not clearly held: ${required}.`,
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
