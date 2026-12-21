import "server-only";

import { z } from "zod";

import type { AiProvider } from "../ai/provider";
import type { ExtractedAd, ProfileFactRef } from "../analysis/types";
import { analysisResultSchema } from "../analysis/types";
import { normalizeText } from "../analysis/scoring";

export const coverLetterInputSchema = z.object({
  analysis: analysisResultSchema,
  motivation: z.string().max(1_000).optional(),
  language: z.enum(["fi", "en", "ask"]).optional(),
});

export type CoverLetterInput = z.infer<typeof coverLetterInputSchema>;

export const coverLetterOutputSchema = z.object({
  letter: z.string().min(50).max(1_200),
  language: z.enum(["fi", "en"]),
});

export type CoverLetterOutput = z.infer<typeof coverLetterOutputSchema>;

export interface ClaimCheck {
  claim: string;
  supported: boolean;
  profileFactId: string | null;
  issue?: string;
}

export interface LetterResult {
  letter: string;
  language: "fi" | "en";
  claims: ClaimCheck[];
  needsChoice: boolean;
}

const FINNISH_INDICATORS = [
  "suomi",
  "finnish",
  "suomen",
  "helsinki",
  "espoo",
  "vantaa",
  "tampere",
];
const ENGLISH_INDICATORS = ["english", "englanti", "finland"];

function detectAdLanguage(ad: ExtractedAd): "fi" | "en" | "unclear" {
  const haystack = normalizeText(
    `${ad.title ?? ""} ${ad.location ?? ""} ${ad.mustHave
      .map((r) => r.text)
      .join(" ")} ${ad.niceToHave.map((r) => r.text).join(" ")}`,
  );

  const fiScore = FINNISH_INDICATORS.filter((w) => haystack.includes(w)).length;
  const enScore = ENGLISH_INDICATORS.filter((w) => haystack.includes(w)).length;

  if (fiScore > enScore) return "fi";
  if (enScore > fiScore) return "en";
  return "unclear";
}

export function selectLanguage(
  ad: ExtractedAd,
  requested: "fi" | "en" | "ask" | undefined,
): { language: "fi" | "en"; needsChoice: boolean } {
  if (requested === "fi") return { language: "fi", needsChoice: false };
  if (requested === "en") return { language: "en", needsChoice: false };

  const detected = detectAdLanguage(ad);
  if (detected === "fi") return { language: "fi", needsChoice: false };
  if (detected === "en") return { language: "en", needsChoice: false };

  return { language: "fi", needsChoice: true };
}

const LETTER_SYSTEM_PROMPT_TEMPLATE = (language: "fi" | "en") => {
  const finnish = language === "fi";
  const languageName = finnish ? "suomea" : "englantia";
  return `
You write a tailored cover letter for a job application. Write ONLY in ${languageName}.

Constraints:
- Approximately 200-300 words.
- Structure: studies and current goal; why the role is interesting (grounded in the advertisement evidence); relevant experience; technologies with honest gaps; teamwork approach; concise thanks/closing.
- Use ONLY the approved profile facts and verified advertisement evidence provided. Never invent experience, qualifications, company knowledge, or enthusiasm.
- Never describe project experience as paid software-development employment.
- Never claim team-owned achievements as solely your own.
- Do not include the applicant's name or contact details; these are inserted locally.
- Return ONLY a JSON object with fields "letter" and "language". No markdown fences, no prose.
`.trim();
};

function buildLetterPrompt(
  language: "fi" | "en",
  profileFacts: ProfileFactRef[],
  ad: ExtractedAd,
  motivation: string | undefined,
): string {
  const relevantFacts = profileFacts.filter((f) => f.approval === "approved");
  const factLines = relevantFacts
    .map(
      (f) =>
        `[${f.id}] ${f.category}: ${language === "fi" ? f.textFi : f.textEn}`,
    )
    .join("\n");

  const adEvidence = [
    ...ad.mustHave,
    ...ad.niceToHave,
  ]
    .map((r) => `- [line ${r.evidence.line}] ${r.evidence.quote}: ${r.text}`)
    .join("\n");

  const motivationSection = motivation
    ? `\nApplicant motivation note:\n${motivation}\n`
    : "";

  return `
${LETTER_SYSTEM_PROMPT_TEMPLATE(language)}

Approved profile facts (use only these; cite by ID where natural):
${factLines}

Verified advertisement evidence:
${adEvidence}
${motivationSection}

Target language: ${language}.
`;
}

function extractTechnologyMentions(letter: string): string[] {
  const found = new Set<string>();
  const normalized = normalizeText(letter);
  for (const [canonical, aliases] of Object.entries({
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
  } as Record<string, string[]>)) {
    const candidates = [canonical, ...aliases];
    if (candidates.some((alias) => normalized.includes(normalizeText(alias)))) {
      found.add(canonical);
    }
  }
  return Array.from(found);
}

function hasPaidSoftwareFact(profileFacts: ProfileFactRef[]): boolean {
  return profileFacts.some(
    (f) =>
      f.approval === "approved" &&
      f.experienceType === "paid_software",
  );
}

function hasMineOwnershipFact(profileFacts: ProfileFactRef[]): boolean {
  return profileFacts.some(
    (f) => f.approval === "approved" && f.ownership === "mine",
  );
}

export function verifyLetterClaims(
  letter: string,
  profileFacts: ProfileFactRef[],
): ClaimCheck[] {
  const claims: ClaimCheck[] = [];
  const approvedFacts = profileFacts.filter((f) => f.approval === "approved");

  const techMentions = extractTechnologyMentions(letter);
  for (const tech of techMentions) {
    const supported = approvedFacts.some((f) => {
      const techMeta =
        typeof f.structuredMetadata?.technology === "string"
          ? normalizeText(f.structuredMetadata.technology)
          : "";
      return (
        techMeta === normalizeText(tech) ||
        normalizeText(`${f.textFi} ${f.textEn}`).includes(normalizeText(tech))
      );
    });
    const fact = approvedFacts.find((f) => {
      const techMeta =
        typeof f.structuredMetadata?.technology === "string"
          ? normalizeText(f.structuredMetadata.technology)
          : "";
      return (
        techMeta === normalizeText(tech) ||
        normalizeText(`${f.textFi} ${f.textEn}`).includes(normalizeText(tech))
      );
    });
    claims.push({
      claim: `Experience with "${tech}".`,
      supported,
      profileFactId: fact?.id ?? null,
      issue: supported
        ? undefined
        : `No approved profile fact supports "${tech}".`,
    });
  }

  const professionalWording =
    /paid software|professional software|years of (paid )?(professional )?(software )?(development|experience)|ammattimainen (ohjelmisto )?kehitys/i.test(
      letter,
    );
  if (professionalWording && !hasPaidSoftwareFact(profileFacts)) {
    claims.push({
      claim: "Paid professional software-development experience.",
      supported: false,
      profileFactId: null,
      issue: "No approved paid-software employment fact supports this claim.",
    });
  }

  const soloTeamWording =
    /\b(I|minä) (led|managed|built|created|developed)\b/i.test(letter) &&
    !hasMineOwnershipFact(profileFacts);
  if (soloTeamWording) {
    claims.push({
      claim: "Individual ownership of a team achievement.",
      supported: false,
      profileFactId: null,
      issue: "No approved individually-owned fact supports this claim.",
    });
  }

  return claims;
}

const letterModelSchema = z.object({
  letter: z.string().min(50).max(1_200),
  language: z.enum(["fi", "en"]),
});

export async function generateLetter(
  provider: AiProvider,
  profileFacts: ProfileFactRef[],
  input: CoverLetterInput,
): Promise<LetterResult> {
  const parsed = coverLetterInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new z.ZodError(parsed.error.issues);
  }

  const { analysis, motivation, language: requestedLanguage } = parsed.data;
  const ad = analysis.extracted;

  const { language, needsChoice } = selectLanguage(ad, requestedLanguage);

  const prompt = buildLetterPrompt(language, profileFacts, ad, motivation);

  let letter: string;
  let modelLanguage: "fi" | "en";
  try {
    const output = await provider.generateJson<{
      letter: string;
      language: "fi" | "en";
    }>({
      prompt,
      schema: letterModelSchema,
      timeoutMs: 20_000,
    });
    letter = output.letter;
    modelLanguage = output.language;
  } catch (cause) {
    throw new Error(
      `Cover-letter generation failed: ${
        cause instanceof Error ? cause.message : String(cause)
      }`,
    );
  }

  const claims = verifyLetterClaims(letter, profileFacts);

  return {
    letter,
    language: modelLanguage,
    claims,
    needsChoice,
  };
}
