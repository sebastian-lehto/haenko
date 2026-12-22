import "server-only";

import type {
  ExtractedAd,
  MatchCredit,
  MatchedRequirement,
  ProfileFactRef,
  ScoringConfig,
  ScoringResult,
  Verdict,
} from "./types";
import { DEFAULT_SCORING_CONFIG } from "./types";

const TECH_ALIASES: Record<string, string[]> = {
  "react native": ["react native", "react-native", "expo"],
  react: ["react", "react.js"],
  nextjs: ["next.js", "nextjs", "next"],
  node: ["node.js", "nodejs", "node", "express"],
  python: ["python", "fastapi", "django"],
  java: ["java", "spring"],
  postgresql: ["postgresql", "postgres"],
  sqlite: ["sqlite"],
  mongodb: ["mongodb", "mongo"],
  gcp: ["gcp", "google cloud"],
  aws: ["aws", "amazon web services"],
  docker: ["docker"],
  git: ["git", "github", "gitlab"],
  cypress: ["cypress"],
  playwright: ["playwright"],
  vitest: ["vitest"],
  robotframework: ["robot framework", "robotframework"],
  typescript: ["typescript", "ts"],
  javascript: ["javascript", "js"],
};

const RELATED: Record<string, string[]> = {
  gcp: ["cloud", "aws", "azure"],
  aws: ["cloud", "gcp", "azure"],
  node: ["express", "backend", "node.js"],
  react: ["frontend", "next.js", "react native"],
};

export function normalizeText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function canonicalTechnology(text: string): string | null {
  const normalized = normalizeText(text);
  for (const [canonical, aliases] of Object.entries(TECH_ALIASES)) {
    const candidates = [canonical, ...aliases];
    if (candidates.some((alias) => containsTerm(normalized, alias))) {
      return canonical;
    }
  }
  return null;
}

function containsTerm(text: string, term: string): boolean {
  const normalizedText = ` ${normalizeText(text)} `;
  const normalizedTerm = normalizeText(term);
  return normalizedTerm.length > 0 && normalizedText.includes(` ${normalizedTerm} `);
}

function explicitlyNegates(text: string, term: string): boolean {
  return text.split(/[.;\n]/).some((clause) => {
    const normalized = normalizeText(clause);
    return /^(no|not|without|never|lack|lacks|lacking)\b/.test(normalized) &&
      containsTerm(normalized, term);
  });
}

function factKeywords(fact: ProfileFactRef): string[] {
  const keywords = new Set<string>();

  const metaTech = fact.structuredMetadata?.technology;
  if (typeof metaTech === "string") {
    keywords.add(normalizeText(metaTech));
  }

  const project = fact.structuredMetadata?.project;
  if (typeof project === "string") {
    keywords.add(normalizeText(project));
  }

  keywords.add(normalizeText(fact.textFi));
  keywords.add(normalizeText(fact.textEn));

  return Array.from(keywords);
}

function creditForFact(
  fact: ProfileFactRef,
  requirementText: string,
): { credit: MatchCredit; related: boolean } {
  const reqCanon = canonicalTechnology(requirementText);
  const factText = normalizeText(`${fact.textFi} ${fact.textEn}`);
  const keywords = factKeywords(fact);

  if (
    reqCanon &&
    [fact.textFi, fact.textEn].some((text) => explicitlyNegates(text, reqCanon))
  ) {
    return { credit: "missing", related: false };
  }

  const directMatch = keywords.some((k) =>
    reqCanon ? containsTerm(k, reqCanon) : false,
  ) || factText.includes(normalizeText(requirementText));

  if (directMatch) {
    if (
      fact.experienceType === "paid_software" ||
      fact.skillLevel === "professional"
    ) {
      return { credit: "met", related: false };
    }
    if (fact.skillLevel === "project") {
      return { credit: "partial", related: false };
    }
    return { credit: "partial", related: false };
  }

  if (reqCanon) {
    const related = RELATED[reqCanon] ?? [];
    const hasRelated = keywords.some((k) =>
      related.some((rel) => k.includes(normalizeText(rel))),
    );
    if (hasRelated) {
      return { credit: "partial", related: true };
    }
  }

  return { credit: "missing", related: false };
}

interface RequirementMatch {
  credit: MatchCredit;
  fact: ProfileFactRef | null;
  explanation: string;
}

function bestFactMatch(
  requirementText: string,
  facts: ProfileFactRef[],
): RequirementMatch | null {
  const matches = facts
    .map((fact) => ({ fact, result: creditForFact(fact, requirementText) }))
    .filter(({ result }) => result.credit !== "missing")
    .sort((a, b) => creditRank(b.result.credit) - creditRank(a.result.credit));
  const best = matches[0];
  if (!best) return null;
  return {
    credit: best.result.credit,
    fact: best.fact,
    explanation: best.result.related
      ? `Related experience supports "${requirementText}" indirectly.`
      : `Approved fact supports "${requirementText}".`,
  };
}

function factsWithTechnology(
  facts: ProfileFactRef[],
  technology: string,
): ProfileFactRef[] {
  return facts.filter((fact) =>
    factKeywords(fact).some((keyword) => containsTerm(keyword, technology)) &&
    ![fact.textFi, fact.textEn].some((text) => explicitlyNegates(text, technology)),
  );
}

function distinctProjectFacts(facts: ProfileFactRef[]): ProfileFactRef[] {
  const seen = new Set<string>();
  return facts.filter((fact) => {
    const metadataId = fact.structuredMetadata?.projectId;
    const metadataName = fact.structuredMetadata?.project;
    const label = fact.textEn.match(/^([^:]{2,80}):/)?.[1];
    const key = normalizeText(
      (typeof metadataId === "string" && metadataId) ||
        (typeof metadataName === "string" && metadataName) ||
        label ||
        fact.id,
    );
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function matchTechnology(
  requirementText: string,
  facts: ProfileFactRef[],
): RequirementMatch | null {
  const technology = canonicalTechnology(requirementText);
  if (!technology) return null;

  const matchingFacts = factsWithTechnology(facts, technology);
  if (matchingFacts.length === 0) return null;

  const professionalFact = matchingFacts.find((fact) =>
    fact.experienceType === "paid_software" || fact.skillLevel === "professional",
  );
  if (professionalFact) {
    return {
      credit: "met",
      fact: professionalFact,
      explanation: `Approved professional experience supports "${requirementText}".`,
    };
  }

  const skillFact = matchingFacts.find((fact) => fact.category === "skills");
  const projectFacts = distinctProjectFacts(
    matchingFacts.filter((fact) => fact.category === "projects"),
  );
  if (projectFacts.length >= 2 || (skillFact && projectFacts.length >= 1)) {
    return {
      credit: "met",
      fact: skillFact ?? projectFacts[0] ?? null,
      explanation: `The skill is listed in the profile and supported by ${projectFacts.length} approved project${projectFacts.length === 1 ? "" : "s"}.`,
    };
  }

  return {
    credit: "partial",
    fact: matchingFacts[0] ?? null,
    explanation: `Approved project-level evidence supports "${requirementText}".`,
  };
}

function matchLanguageRequirement(
  requirementText: string,
  facts: ProfileFactRef[],
): RequirementMatch | null {
  const languages = ["finnish", "english", "swedish", "german", "french", "spanish"]
    .filter((language) => containsTerm(requirementText, language));
  if (languages.length === 0) return null;

  const matchedFacts = languages.map((language) =>
    facts.find((fact) =>
      fact.category === "languages" &&
      [fact.textFi, fact.textEn].some((text) => containsTerm(text, language)),
    ),
  );
  const supportedFacts = matchedFacts.filter(
    (fact): fact is ProfileFactRef => fact !== undefined,
  );
  if (supportedFacts.length === 0) return null;

  const asksForGoodLevel = /\b(good|excellent|fluent|proficient)\b/i.test(requirementText);
  const qualityTerms = ["native", "excellent", "fluent", "proficient", "good", "erinomainen", "äidinkieli"];
  const allAtRequiredLevel = matchedFacts.every((fact) =>
    fact !== undefined &&
    (!asksForGoodLevel || [fact.textFi, fact.textEn].some((text) =>
      qualityTerms.some((term) => containsTerm(text, term)),
    )),
  );

  return {
    credit: allAtRequiredLevel ? "met" : "partial",
    fact: supportedFacts[0] ?? null,
    explanation: allAtRequiredLevel
      ? `Approved language facts support the required ${languages.join(" and ")} level.`
      : `Approved language facts support some or all of ${languages.join(" and ")}, but the requested proficiency level is not fully stated.`,
  };
}

function matchSemanticRequirement(
  requirementText: string,
  facts: ProfileFactRef[],
): RequirementMatch | null {
  const normalized = normalizeText(requirementText);

  if (/\b(bachelor|b sc|degree|kandidaatti)\b/.test(normalized)) {
    const degree = facts.find((fact) =>
      fact.category === "education" &&
      [fact.textFi, fact.textEn].some((text) =>
        /bachelor|b sc|computer science|tietojenkäsittelytieteen kandidaatti|kandidaatti/i.test(text),
      ),
    );
    if (degree) {
      return {
        credit: "met",
        fact: degree,
        explanation: "The approved computer science bachelor's degree meets this education requirement.",
      };
    }
  }

  if (/independent|independently|autonom|itsenäinen/.test(normalized)) {
    const fact = facts.find((candidate) =>
      candidate.category === "working_practices" &&
      [candidate.textFi, candidate.textEn].some((text) =>
        /independent|autonom|itsenäinen/i.test(text),
      ),
    );
    if (fact) {
      return {
        credit: "met",
        fact,
        explanation: "The approved working-practices fact explicitly mentions independent work.",
      };
    }
  }

  if (/programming fundamentals|logical thinking|programming basics/.test(normalized)) {
    const degree = facts.find((fact) =>
      fact.category === "education" &&
      [fact.textFi, fact.textEn].some((text) =>
        /computer science|tietojenkäsittelytieteen kandidaatti|kandidaatti/i.test(text),
      ),
    );
    if (degree) {
      return {
        credit: "met",
        fact: degree,
        explanation: "The approved computer science degree supports programming fundamentals.",
      };
    }
  }

  if (/curiosity|motivation|willingness to learn|learn new/.test(normalized)) {
    const study = facts.find((fact) =>
      fact.category === "education" &&
      [fact.textFi, fact.textEn].some((text) => /studies|opint|expected graduation|2027/i.test(text)),
    );
    if (study) {
      return {
        credit: "partial",
        fact: study,
        explanation: "Ongoing master's studies support continued learning, though motivation is not claimed as a profile fact.",
      };
    }
  }

  if (/attention to detail|keen eye for detail|well functioning product features/.test(normalized)) {
    const fact = facts.find((candidate) =>
      [candidate.textFi, candidate.textEn].some((text) =>
        /attention to detail|keen eye for detail|product quality|laatu|yksityiskoht/i.test(text),
      ),
    );
    if (fact) {
      return {
        credit: "met",
        fact,
        explanation: "An approved profile fact explicitly supports attention to detail and product quality.",
      };
    }
  }

  if (/automating busywork|fixing problems at the root|root cause/.test(normalized)) {
    const fact = facts.find((candidate) =>
      [candidate.textFi, candidate.textEn].some((text) =>
        /automating|automation|root cause|underlying problem|juurisyy|automatiso/i.test(text),
      ),
    );
    if (fact) {
      return {
        credit: "met",
        fact,
        explanation: "An approved profile fact supports automation and root-cause problem solving.",
      };
    }
  }

  if (/team oriented|team-oriented|distributed teams|team environment/.test(normalized)) {
    const fact = facts.find((candidate) =>
      candidate.category === "working_practices" &&
      [candidate.textFi, candidate.textEn].some((text) =>
        /team|tiimi|scrum|retrospective|daily meeting/i.test(text),
      ),
    );
    if (fact) {
      return {
        credit: "partial",
        fact,
        explanation: "Approved team-project and collaboration evidence is present; distributed-team experience is not claimed.",
      };
    }
  }

  if (/personal or school projects|projects you can show/.test(normalized)) {
    const project = facts.find((fact) => fact.category === "projects");
    if (project) {
      return {
        credit: "partial",
        fact: project,
        explanation: "The profile includes approved personal and team projects; public portfolio links are not recorded.",
      };
    }
  }

  if (/\b\d+\+? years?\b/.test(normalized) && /work experience|fullstack/.test(normalized)) {
    const reactFacts = factsWithTechnology(facts, "react");
    const backendFacts = ["java", "node", "python"].flatMap((tech) =>
      factsWithTechnology(facts, tech),
    );
    if (reactFacts.length > 0 && backendFacts.length > 0) {
      return {
        credit: "partial",
        fact: reactFacts[0] ?? null,
        explanation: "Relevant frontend and backend project skills are present, but the profile does not establish the required years of fullstack employment.",
      };
    }
  }

  if (/git/.test(normalized) && /ci|continuous integration|cicd/.test(normalized)) {
    const gitFacts = factsWithTechnology(facts, "git");
    const ciFacts = facts.filter((fact) =>
      [fact.textFi, fact.textEn].some((text) =>
        /github actions|continuous integration|\bci\b|\bcicd\b/i.test(text),
      ),
    );
    if (gitFacts.length > 0 && ciFacts.length > 0) {
      return {
        credit: "met",
        fact: gitFacts[0] ?? ciFacts[0] ?? null,
        explanation: "Approved Git and CI evidence is present across the skills and project facts.",
      };
    }
  }

  if (/ai agents|prompt engineering|ai assisted|ai tools/.test(normalized)) {
    const fact = facts.find((candidate) =>
      [candidate.textFi, candidate.textEn].some((text) => /\bai\b|agent|tekoäly/i.test(text)),
    );
    if (fact) {
      return {
        credit: "partial",
        fact,
        explanation: "An approved AI-agent project supports this, but regular use of AI-assisted development tools is not explicitly recorded.",
      };
    }
  }

  return null;
}

export function matchRequirements(
  ad: ExtractedAd,
  profileFacts: ProfileFactRef[],
): MatchedRequirement[] {
  const approvedFacts = profileFacts.filter((f) => f.approval === "approved");
  const allRequirements = [
    ...ad.mustHave.map((r) => ({ ...r, category: "must-have" as const })),
    ...ad.niceToHave.map((r) => ({ ...r, category: "nice-to-have" as const })),
  ];

  return allRequirements.map((requirement) => {
    const best = matchLanguageRequirement(requirement.text, approvedFacts) ??
      matchSemanticRequirement(requirement.text, approvedFacts) ??
      matchTechnology(requirement.text, approvedFacts) ??
      bestFactMatch(requirement.text, approvedFacts) ?? {
        credit: "missing" as const,
        fact: null,
        explanation: `No approved profile fact supports "${requirement.text}".`,
      };

    return {
      requirement,
      credit: best.credit,
      profileFactId: best.fact?.id ?? null,
      explanation: best.explanation,
    };
  });
}

function creditRank(credit: MatchCredit): number {
  switch (credit) {
    case "met": return 4;
    case "partial": return 3;
    case "project": return 2;
    case "missing": return 1;
    default: return 0;
  }
}

export function calculateCoverage(
  matched: MatchedRequirement[],
  category: "must-have" | "nice-to-have",
): { coverage: number; assessable: number; credits: number } {
  const relevant = matched.filter((m) => m.requirement.category === category);
  const assessable = relevant.length;
  const credits = relevant.reduce(
    (sum, m) => sum + creditValue(m.credit),
    0,
  );
  const coverage = assessable === 0 ? 0 : credits / assessable;
  return { coverage, assessable, credits };
}

function creditValue(credit: MatchCredit): number {
  switch (credit) {
    case "met": return 1.0;
    case "partial": return 0.5;
    case "project": return 0.25;
    default: return 0;
  }
}

export function calculateScore(
  matched: MatchedRequirement[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): ScoringResult {
  const mustHave = calculateCoverage(matched, "must-have");
  const niceToHave = calculateCoverage(matched, "nice-to-have");

  let score: number;
  if (niceToHave.assessable === 0) {
    score = Math.round(100 * mustHave.coverage);
  } else {
    score = Math.round(
      (config.mustHaveWeight / 100) * mustHave.coverage * 100 +
        (config.niceToHaveWeight / 100) * niceToHave.coverage * 100,
    );
  }

  score = Math.min(100, Math.max(0, score));

  return {
    mustHaveCoverage: mustHave.coverage,
    niceToHaveCoverage: niceToHave.coverage,
    score,
    matchedRequirements: matched,
  };
}

export function determineVerdict(
  score: number,
  gates: Array<{ outcome: string }>,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): { verdict: Verdict; reason: string } {
  const hardReject = gates.some((g) => g.outcome === "hardReject");
  if (hardReject) {
    return { verdict: "skip", reason: "A configured eligibility gate hard-rejected this advertisement." };
  }

  if (score >= config.applyThreshold) {
    return { verdict: "apply", reason: `Score ${score} meets Apply threshold (>= ${config.applyThreshold}).` };
  }

  if (score >= config.maybeThreshold) {
    return { verdict: "maybe", reason: `Score ${score} is within Maybe range (${config.maybeThreshold}–${config.applyThreshold - 1}).` };
  }

  return { verdict: "skip", reason: `Score ${score} is below the Skip threshold (< ${config.maybeThreshold}).` };
}
