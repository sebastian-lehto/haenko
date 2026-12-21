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
  react: ["react", "react.js"],
  nextjs: ["next.js", "nextjs", "next"],
  "react native": ["react native", "react-native", "expo"],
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
    if (candidates.some((alias) => normalized.includes(normalizeText(alias)))) {
      return canonical;
    }
  }
  return null;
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

  const directMatch = keywords.some((k) =>
    reqCanon ? k.includes(normalizeText(reqCanon)) : false,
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
    let best: { credit: MatchCredit; fact: ProfileFactRef | null; explanation: string } = {
      credit: "missing",
      fact: null,
      explanation: "No matching approved profile fact found.",
    };

    for (const fact of approvedFacts) {
      const result = creditForFact(fact, requirement.text);
      const rank = creditRank(result.credit);
      if (rank > creditRank(best.credit)) {
        best = {
          credit: result.credit,
          fact,
          explanation: result.credit === "missing"
            ? `No approved fact supports "${requirement.text}".`
            : result.related
              ? `Related experience supports "${requirement.text}" indirectly.`
              : `Approved fact supports "${requirement.text}".`,
        };
      }
    }

    if (best.credit === "missing") {
      best.explanation = `No approved profile fact supports "${requirement.text}".`;
    }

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
