import "server-only";

import type {
  AtsKeyword,
  ExtractedAd,
  MatchedRequirement,
  ProfileFactRef,
} from "./types";
import { canonicalTechnology, normalizeText } from "./scoring";

const ATS_TERMS: Array<{ keyword: string; aliases: string[] }> = [
  { keyword: "react native", aliases: ["react native", "react-native", "expo"] },
  { keyword: "react", aliases: ["react", "react.js"] },
  { keyword: "next.js", aliases: ["next.js", "nextjs"] },
  { keyword: "javascript", aliases: ["javascript", "js"] },
  { keyword: "typescript", aliases: ["typescript", "ts"] },
  { keyword: "node.js", aliases: ["node.js", "nodejs", "node"] },
  { keyword: "express", aliases: ["express", "express.js"] },
  { keyword: "graphql", aliases: ["graphql"] },
  { keyword: "java", aliases: ["java"] },
  { keyword: "spring boot", aliases: ["spring boot", "springboot"] },
  { keyword: "spring", aliases: ["spring"] },
  { keyword: "python", aliases: ["python"] },
  { keyword: "fastapi", aliases: ["fastapi"] },
  { keyword: "django", aliases: ["django"] },
  { keyword: "prisma", aliases: ["prisma"] },
  { keyword: "sql", aliases: ["sql", "postgresql", "postgres", "sqlite", "mysql", "mariadb"] },
  { keyword: "postgresql", aliases: ["postgresql", "postgres"] },
  { keyword: "sqlite", aliases: ["sqlite"] },
  { keyword: "mongodb", aliases: ["mongodb", "mongo"] },
  { keyword: "rest apis", aliases: ["rest api", "rest apis"] },
  { keyword: "aws", aliases: ["aws", "amazon web services"] },
  { keyword: "azure", aliases: ["azure"] },
  { keyword: "gcp", aliases: ["gcp", "google cloud"] },
  { keyword: "cdk", aliases: ["cdk", "cloud development kit"] },
  { keyword: "docker", aliases: ["docker"] },
  { keyword: "git", aliases: ["git"] },
  { keyword: "github actions", aliases: ["github actions"] },
  { keyword: "ci/cd", aliases: ["ci/cd", "continuous integration", "continuous delivery"] },
  { keyword: "robot framework", aliases: ["robot framework", "robotframework"] },
  { keyword: "cypress", aliases: ["cypress"] },
  { keyword: "playwright", aliases: ["playwright"] },
  { keyword: "vitest", aliases: ["vitest"] },
  { keyword: "angular", aliases: ["angular"] },
  { keyword: "vue", aliases: ["vue.js", "vue"] },
  { keyword: "state management", aliases: ["state management"] },
  { keyword: "automated testing", aliases: ["automated testing", "test automation", "automated tests"] },
  { keyword: "programming fundamentals", aliases: ["programming fundamentals", "programming basics"] },
  { keyword: "automation", aliases: ["automation", "automating", "automated"] },
  { keyword: "root cause analysis", aliases: ["root cause analysis", "fixing problems at the root"] },
  { keyword: "attention to detail", aliases: ["attention to detail", "keen eye for detail"] },
  { keyword: "product quality", aliases: ["product quality", "well functioning product features"] },
  { keyword: "team collaboration", aliases: ["team oriented", "team-oriented", "team collaboration"] },
  { keyword: "fullstack", aliases: ["fullstack", "full-stack"] },
  { keyword: "frontend", aliases: ["frontend", "front end", "front-end"] },
  { keyword: "backend", aliases: ["backend", "back end", "back-end"] },
  { keyword: "monitoring", aliases: ["monitoring"] },
  { keyword: "debugging", aliases: ["debugging"] },
  { keyword: "production systems", aliases: ["production systems"] },
  { keyword: "ai agents", aliases: ["ai agents", "agentic development"] },
  { keyword: "prompt engineering", aliases: ["prompt engineering"] },
  { keyword: "bachelor's degree", aliases: ["bachelor's degree", "bachelors degree", "b.sc.", "bsc"] },
  { keyword: "computer science", aliases: ["computer science", "computer sciences"] },
  { keyword: "english", aliases: ["english"] },
  { keyword: "finnish", aliases: ["finnish"] },
  { keyword: "swedish", aliases: ["swedish"] },
];

const GENERIC_TECH_LABELS = new Set([
  "technology",
  "technologies",
  "tool",
  "tools",
  "framework",
  "frameworks",
  "platform",
  "platforms",
  "cloud",
  "development",
  "programming",
  "experience",
  "skills",
  "knowledge",
  "other technologies",
]);

function includesTerm(text: string, term: string): boolean {
  const normalizedText = ` ${normalizeText(text)} `;
  const normalizedTerm = normalizeText(term);
  return normalizedTerm.length > 0 && normalizedText.includes(` ${normalizedTerm} `);
}

function termAliases(keyword: string): string[] {
  const entry = ATS_TERMS.find((term) => term.keyword === keyword);
  return entry ? [entry.keyword, ...entry.aliases] : [keyword];
}

export function extractKeywords(ad: ExtractedAd): string[] {
  const found = new Set<string>();
  const sources = [
    ad.title ?? "",
    ...ad.technologies,
    ...ad.languages,
    ...ad.mustHave.map((r) => r.text),
    ...ad.niceToHave.map((r) => r.text),
  ];

  for (const term of ATS_TERMS) {
    if (sources.some((source) => term.aliases.some((alias) => includesTerm(source, alias)))) {
      found.add(term.keyword);
    }
  }

  for (const technology of ad.technologies) {
    const normalized = normalizeText(technology);
    const parts = normalized.split(" ");
    const alreadyCovered = ATS_TERMS.some((term) =>
      term.aliases.some((alias) => includesTerm(technology, alias)),
    );
    if (
      !alreadyCovered &&
      parts.length <= 4 &&
      !GENERIC_TECH_LABELS.has(normalized) &&
      !parts.some((part) => GENERIC_TECH_LABELS.has(part))
    ) {
      found.add(normalized);
    }
  }

  return Array.from(found).sort();
}

function explicitlyNegates(keyword: string, text: string): boolean {
  return text
    .split(/[.;\n]/)
    .some((clause) => {
      const normalized = normalizeText(clause);
      const startsWithNegation = /^(no|not|without|never|lack|lacks|lacking)\b/.test(normalized);
      return startsWithNegation && termAliases(keyword).some((alias) => includesTerm(normalized, alias));
    });
}

function supportsKeyword(
  keyword: string,
  fact: ProfileFactRef,
): { supported: boolean; partial: boolean } {
  const texts = [
    fact.textFi,
    fact.textEn,
    typeof fact.structuredMetadata?.technology === "string" ? fact.structuredMetadata.technology : "",
    typeof fact.structuredMetadata?.project === "string" ? fact.structuredMetadata.project : "",
  ];

  if (texts.some((text) => explicitlyNegates(keyword, text))) {
    return { supported: false, partial: false };
  }

  const canon = canonicalTechnology(keyword);
  const aliases = termAliases(keyword);
  const direct = texts.some((text) => aliases.some((alias) => includesTerm(text, alias)));
  const canonicalMatch = canon
    ? texts.some((text) => includesTerm(text, canon))
    : false;

  if (direct || canonicalMatch) {
    const level = fact.skillLevel;
    const type = fact.experienceType;
    if (level === "professional" || type === "paid_software") {
      return { supported: true, partial: false };
    }
    return { supported: false, partial: true };
  }

  return { supported: false, partial: false };
}

export function buildAtsKeywords(
  ad: ExtractedAd,
  matched: MatchedRequirement[],
  profileFacts: ProfileFactRef[],
): AtsKeyword[] {
  const approvedFacts = profileFacts.filter((f) => f.approval === "approved");
  const keywords = extractKeywords(ad);

  return keywords.map((keyword) => {
    let classification: AtsKeyword["classification"] = "unsupported";
    let profileFactId: AtsKeyword["profileFactId"] = null;
    let evidence = `No approved profile fact supports "${keyword}".`;

    const requirementMatch = matched.find((item) =>
      termAliases(keyword).some((alias) => includesTerm(item.requirement.text, alias)),
    );
    const explicitNegative = approvedFacts.find((fact) =>
      [fact.textFi, fact.textEn].some((text) => explicitlyNegates(keyword, text)),
    );

    if (explicitNegative) {
      evidence = `The profile explicitly says there is no experience with "${keyword}".`;
    } else if (requirementMatch?.credit === "met" && requirementMatch.profileFactId) {
      classification = "supported";
      profileFactId = requirementMatch.profileFactId;
      evidence = `The matched profile evidence supports "${keyword}".`;
    } else if (requirementMatch?.credit === "partial" && requirementMatch.profileFactId) {
      classification = "partial";
      profileFactId = requirementMatch.profileFactId;
      evidence = `The matched profile evidence partially supports "${keyword}".`;
    }

    if (classification === "unsupported" && !explicitNegative) {
      for (const fact of approvedFacts) {
        const result = supportsKeyword(keyword, fact);
        if (result.supported) {
          classification = "supported";
          profileFactId = fact.id;
          evidence = `Approved fact "${fact.textEn}" supports "${keyword}".`;
          break;
        }
        if (result.partial && classification === "unsupported") {
          classification = "partial";
          profileFactId = fact.id;
          evidence = `Related experience in "${fact.textEn}" partially supports "${keyword}".`;
        }
      }
    }

    if (classification === "unsupported" && !explicitNegative && canonicalTechnology(keyword)) {
      classification = "ambiguous";
      evidence = `"${keyword}" appears in the advertisement but is not mapped to an approved profile fact.`;
    }

    return {
      keyword,
      canonical: canonicalTechnology(keyword) ?? keyword,
      classification,
      profileFactId,
      evidence,
    };
  });
}
