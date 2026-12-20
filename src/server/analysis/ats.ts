import "server-only";

import type {
  AtsKeyword,
  ExtractedAd,
  MatchedRequirement,
  ProfileFactRef,
} from "./types";
import { canonicalTechnology, normalizeText } from "./scoring";

const STOP_WORDS = new Set([
  "the", "and", "or", "a", "an", "in", "on", "at", "to", "for", "of", "with",
  "we", "are", "looking", "seek", "seeking", "role", "position", "job",
  "team", "our", "your", "you", "will", "must", "should", "can", "experience",
  "skills", "knowledge", "ability", "strong", "good", "great",
]);

const FINNISH_STOP_WORDS = new Set([
  "ja", "tai", "on", "me", "te", "heidän", "sinä", "minä", "haemme", "etsimme",
  "työ", "tehtävä", "rooli", "paikka", "työntekijä", "osaaminen", "taito",
  "kokemus", "vahva", "hyvä", "erinomainen",
]);

function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(/\s+/)
    .filter((token) => token.length > 2)
    .filter((token) => !STOP_WORDS.has(token) && !FINNISH_STOP_WORDS.has(token));
}

export function extractKeywords(ad: ExtractedAd): string[] {
  const found = new Set<string>();

  const sources = [
    ad.title ?? "",
    ad.location ?? "",
    ...ad.technologies,
    ...ad.languages,
    ...ad.mustHave.map((r) => r.text),
    ...ad.niceToHave.map((r) => r.text),
  ];

  for (const source of sources) {
    for (const token of tokenize(source)) {
      found.add(token);
    }
  }

  return Array.from(found).sort();
}

function supportsKeyword(
  keyword: string,
  fact: ProfileFactRef,
): { supported: boolean; partial: boolean } {
  const keywords = [
    normalizeText(fact.textFi),
    normalizeText(fact.textEn),
    typeof fact.structuredMetadata?.technology === "string"
      ? normalizeText(fact.structuredMetadata.technology)
      : "",
    typeof fact.structuredMetadata?.project === "string"
      ? normalizeText(fact.structuredMetadata.project)
      : "",
  ];

  const canon = canonicalTechnology(keyword);
  const direct = keywords.some((k) => k.includes(normalizeText(keyword)));
  const canonicalMatch = canon
    ? keywords.some((k) => k.includes(normalizeText(canon)))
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

    // Ambiguous when keyword looks like a technology but no fact and it's mentioned in ad.
    if (classification === "unsupported" && canonicalTechnology(keyword)) {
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
