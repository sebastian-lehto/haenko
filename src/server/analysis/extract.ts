import "server-only";

import { z } from "zod";

import type { AiProvider } from "../ai/provider";
import { ProviderFailure } from "../ai/provider";
import type {
  Arrangement, ApplicationLanguage, ExtractedAd, Requirement, RoleType, Seniority,
} from "./types";
import {
  applicationLanguageSchema, arrangementSchema, evidenceSchema,
  roleTypeSchema, senioritySchema,
} from "./types";

// Pass 1: structure extraction (no requirements, tiny output)
export const structureRequestSchema = z.object({
  employer: z.string().max(200).nullable().optional(),
  title: z.string().max(200).nullable().optional(),
  location: z.string().max(200).nullable().optional(),
  arrangement: z.string().max(30).optional(),
  seniority: z.string().max(30).optional(),
  roleType: z.string().max(30).optional(),
  technologies: z.array(z.string().max(100)).max(50).optional(),
  languages: z.array(z.string().max(100)).max(20).optional(),
  applicationLanguage: z.string().max(30).optional(),
  redFlags: z.array(z.string().max(200)).max(20).optional(),
}).passthrough();

// Pass 2: requirement line schema (text + line number, no quote — quote added server-side)
const requirementLineSchema = z.object({
  text: z.string().min(1).max(500),
  line: z.number().int().positive(),
}).passthrough();

export const requirementsRequestSchema = z.object({
  mustHave: z.array(requirementLineSchema).max(50).optional(),
  niceToHave: z.array(requirementLineSchema).max(50).optional(),
}).passthrough();

export interface StructureExtraction {
  employer: string | null;
  title: string | null;
  location: string | null;
  arrangement: Arrangement;
  seniority: Seniority;
  roleType: RoleType;
  technologies: string[];
  languages: string[];
  applicationLanguage: ApplicationLanguage;
  redFlags: string[];
}

export interface RequirementLine {
  text: string;
  line: number;
}

export interface RequirementsExtraction {
  mustHave: RequirementLine[];
  niceToHave: RequirementLine[];
}

function toArrangement(value: string | undefined): Arrangement {
  const parsed = arrangementSchema.safeParse(value);
  return parsed.success ? parsed.data : "unclear";
}

function toSeniority(value: string | undefined): Seniority {
  const parsed = senioritySchema.safeParse(value);
  return parsed.success ? parsed.data : "unclear";
}

function toRoleType(value: string | undefined): RoleType {
  const parsed = roleTypeSchema.safeParse(value);
  return parsed.success ? parsed.data : "unclear";
}

function toApplicationLanguage(value: string | undefined): ApplicationLanguage {
  const parsed = applicationLanguageSchema.safeParse(value);
  return parsed.success ? parsed.data : "unclear";
}

function toArray(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .slice(0, max)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function normalizeStructure(value: unknown): StructureExtraction {
  if (typeof value !== "object" || value === null) {
    return {
      employer: null,
      title: null,
      location: null,
      arrangement: "unclear",
      seniority: "unclear",
      roleType: "unclear",
      technologies: [],
      languages: [],
      applicationLanguage: "unclear",
      redFlags: [],
    };
  }

  const obj = value as Record<string, unknown>;
  return {
    employer: typeof obj.employer === "string" ? obj.employer.slice(0, 200) : null,
    title: typeof obj.title === "string" ? obj.title.slice(0, 200) : null,
    location: typeof obj.location === "string" ? obj.location.slice(0, 200) : null,
    arrangement: toArrangement(typeof obj.arrangement === "string" ? obj.arrangement : undefined),
    seniority: toSeniority(typeof obj.seniority === "string" ? obj.seniority : undefined),
    roleType: toRoleType(typeof obj.roleType === "string" ? obj.roleType : undefined),
    technologies: toArray(obj.technologies, 50),
    languages: toArray(obj.languages, 20),
    applicationLanguage: toApplicationLanguage(
      typeof obj.applicationLanguage === "string" ? obj.applicationLanguage : undefined,
    ),
    redFlags: toArray(obj.redFlags, 20),
  };
}

export function normalizeRequirements(value: unknown): RequirementsExtraction {
  if (typeof value !== "object" || value === null) {
    return { mustHave: [], niceToHave: [] };
  }

  const obj = value as Record<string, unknown>;
  const rawMustHave: unknown[] = Array.isArray(obj.mustHave) ? obj.mustHave : [];
  const rawNiceToHave: unknown[] = Array.isArray(obj.niceToHave) ? obj.niceToHave : [];

  const mustHave = rawMustHave
    .filter((item): item is RequirementLine => {
      if (typeof item !== "object" || item === null) return false;
      const record = item as Record<string, unknown>;
      return (
        typeof record.text === "string" &&
        record.text.trim().length > 0 &&
        typeof record.line === "number"
      );
    })
    .map((item) => ({
      text: item.text.trim(),
      line: item.line,
    }));

  const niceToHave = rawNiceToHave
    .filter((item): item is RequirementLine => {
      if (typeof item !== "object" || item === null) return false;
      const record = item as Record<string, unknown>;
      return (
        typeof record.text === "string" &&
        record.text.trim().length > 0 &&
        typeof record.line === "number"
      );
    })
    .map((item) => ({
      text: item.text.trim(),
      line: item.line,
    }));

  return { mustHave, niceToHave };
}

export function isEmptyStructure(s: StructureExtraction): boolean {
  return (
    s.employer === null &&
    s.title === null &&
    s.location === null &&
    s.arrangement === "unclear" &&
    s.seniority === "unclear" &&
    s.roleType === "unclear" &&
    s.technologies.length === 0 &&
    s.languages.length === 0 &&
    s.applicationLanguage === "unclear" &&
    s.redFlags.length === 0
  );
}

export function isEmptyRequirements(r: RequirementsExtraction): boolean {
  return r.mustHave.length === 0 && r.niceToHave.length === 0;
}

const STRUCTURE_EMPTY_FEEDBACK = `
The previous extraction returned no usable fields. The advertisement is real and
contains a job title, location, and other details. Extract at least the title,
location, arrangement, seniority, roleType, and technologies. Return a complete
JSON object; do not return an empty object.
`.trim();

const REQUIREMENTS_EMPTY_FEEDBACK = `
The previous extraction returned no usable requirements. The advertisement
contains requirements. Extract at least the mustHave and niceToHave
requirements with their line numbers. Return a complete JSON object.
`.trim();

async function generateJsonWithRetry(
  provider: AiProvider,
  prompt: string,
  schema: z.ZodType<unknown>,
  emptyCheck: (value: unknown) => boolean,
  emptyFeedbackSuffix: string,
): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      const raw = await provider.generateJson<unknown>({
        prompt,
        schema,
        timeoutMs: 15_000,
      });
      if (emptyCheck(raw)) {
        const emptyError = new ProviderFailure(
          "MALFORMED_OUTPUT",
          "Extraction returned no usable fields.",
        );
        throw emptyError;
      }
      return raw;
    } catch (cause) {
      lastError = cause;
      if (cause instanceof ProviderFailure) {
        const feedbackSuffix =
          cause.message.includes("no usable fields")
            ? emptyFeedbackSuffix
            : `\n\nYour previous response was rejected by the output schema:\n${cause instanceof Error ? cause.message : String(cause)}\nReturn a JSON object that conforms to the schema. Do not omit required fields; use null for unknown text and "unclear" for unknown enums.`;
        const feedback = `${prompt}${feedbackSuffix}`;

        try {
          const raw = await provider.generateJson<unknown>({
            prompt: feedback,
            schema,
            timeoutMs: 15_000,
          });
          if (!emptyCheck(raw)) {
            return raw;
          }
          lastError = new ProviderFailure(
            "MALFORMED_OUTPUT",
            "Retry extraction returned no usable fields.",
          );
        } catch (retryCause) {
          lastError = retryCause;
        }
      }
    }
  }

  throw new ProviderFailure(
    "MALFORMED_OUTPUT",
    `Workers AI could not extract valid output after retries. Last error code: ${lastError instanceof ProviderFailure ? lastError.code : "unknown"}, message: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
    { cause: lastError },
  );
}

export async function extractStructure(
  provider: AiProvider,
  prompt: string,
): Promise<StructureExtraction> {
  const raw = await generateJsonWithRetry(
    provider,
    prompt,
    structureRequestSchema,
    (value) => isEmptyStructure(normalizeStructure(value)),
    STRUCTURE_EMPTY_FEEDBACK,
  );
  return normalizeStructure(raw);
}

export async function extractRequirements(
  provider: AiProvider,
  prompt: string,
): Promise<RequirementsExtraction> {
  const raw = await generateJsonWithRetry(
    provider,
    prompt,
    requirementsRequestSchema,
    (value) => isEmptyRequirements(normalizeRequirements(value)),
    REQUIREMENTS_EMPTY_FEEDBACK,
  );
  return normalizeRequirements(raw);
}

export function combineExtraction(
  structure: StructureExtraction,
  requirements: RequirementsExtraction,
  lines: string[],
): ExtractedAd {
  const toRequirement = (
    item: RequirementLine,
    category: Requirement["category"],
  ): Requirement | null => {
    const lineText = lines[item.line - 1];
    if (!lineText) return null;

    const quote = lineText.trim();
    const evidenceResult = evidenceSchema.safeParse({ line: item.line, quote });
    if (!evidenceResult.success) return null;

    return {
      text: item.text,
      category,
      evidence: evidenceResult.data,
    };
  };

  const mustHave = requirements.mustHave
    .map((item) => toRequirement(item, "must-have"))
    .filter((r): r is Requirement => r !== null);

  const niceToHave = requirements.niceToHave
    .map((item) => toRequirement(item, "nice-to-have"))
    .filter((r): r is Requirement => r !== null);

  return {
    employer: structure.employer,
    title: structure.title,
    location: structure.location,
    arrangement: structure.arrangement,
    seniority: structure.seniority,
    roleType: structure.roleType,
    mustHave,
    niceToHave,
    technologies: structure.technologies,
    languages: structure.languages,
    applicationLanguage: structure.applicationLanguage,
    redFlags: structure.redFlags,
  };
}

export async function extractAd(
  provider: AiProvider,
  structurePrompt: string,
  requirementsPrompt: string,
  lines: string[],
): Promise<ExtractedAd> {
  const structure = await extractStructure(provider, structurePrompt);
  const requirements = await extractRequirements(provider, requirementsPrompt);
  return combineExtraction(structure, requirements, lines);
}
