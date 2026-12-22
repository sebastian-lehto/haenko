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
  arrangement: z.string().max(30).nullish(),
  seniority: z.string().max(30).nullish(),
  roleType: z.string().max(30).nullish(),
  technologies: stringListSchema(50, 100),
  languages: stringListSchema(20, 100),
  applicationLanguage: z.string().max(30).nullish(),
  redFlags: stringListSchema(20, 200),
});

// Pass 2: requirement line schema (text + line number, no quote — quote added server-side)
const requirementLineSchema = z.object({
  text: z.string().min(1).max(500),
  line: z.number().int().positive(),
});

function stringListSchema(maxItems: number, maxLength: number) {
  return z.union([
    z.array(z.string().max(maxLength)).max(maxItems),
    z.string().max(maxLength),
  ]).nullish();
}

export const requirementsRequestSchema = z.object({
  mustHave: z.array(requirementLineSchema).max(50),
  niceToHave: z.array(requirementLineSchema).max(50),
});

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
  if (typeof value === "string") value = [value];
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
        !record.text.trim().endsWith(":") &&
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
        !record.text.trim().endsWith(":") &&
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
The previous extraction returned no usable requirements. Re-examine the numbered
advertisement, especially sections titled qualifications, requirements, what you
bring, bonus points, or preferred. Copy every explicit skill, experience,
education, and language requirement into mustHave or niceToHave with its exact
source line number. Ignore responsibilities and benefits. Return both arrays;
use an empty array only when that category has no matching items.
`.trim();

const EMPTY_EXTRACTION_MESSAGE = "Extraction returned no usable fields.";

async function generateJsonWithRetry(
  provider: AiProvider,
  prompt: string,
  schema: z.ZodType<unknown>,
  emptyCheck: (value: unknown) => boolean,
  emptyFeedbackSuffix: string,
  operation: string,
): Promise<unknown> {
  for (let attempt = 0; attempt <= 1; attempt++) {
    try {
      const raw = await provider.generateJson<unknown>({
        prompt,
        schema,
        timeoutMs: 15_000,
        ...(operation === "job_ad_requirements" ? { maxTokens: 1_024 } : {}),
        operation,
        attempt: attempt + 1,
      });
      if (emptyCheck(raw)) {
        console.warn({
          event: "haenko_ai_output_rejected",
          operation,
          attempt: attempt + 1,
          stage: "empty_output",
        });
        throw new ProviderFailure(
          "MALFORMED_OUTPUT",
          EMPTY_EXTRACTION_MESSAGE,
          undefined,
          { stage: "output_schema", operation },
        );
      }
      return raw;
    } catch (cause) {
      const retryable =
        cause instanceof ProviderFailure &&
        cause.message === EMPTY_EXTRACTION_MESSAGE;
      if (!retryable || attempt === 1) {
        throw cause;
      }
      const feedback = emptyFeedbackSuffix;
      prompt = `${prompt}\n${feedback}`;
    }
  }

  throw new ProviderFailure(
    "MALFORMED_OUTPUT",
    "Workers AI could not extract valid output after one retry.",
    undefined,
    { stage: "output_schema", operation },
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
    "job_ad_structure",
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
    "job_ad_requirements",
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
  ): Requirement => {
    const lineText = lines[item.line - 1];
    if (lineText === undefined || lineText.trim().length === 0) {
      throw new ProviderFailure(
        "MALFORMED_OUTPUT",
        "Workers AI referenced a missing or blank advertisement line.",
      );
    }

    const quote = lineText.trim().slice(0, 500);
    const evidenceResult = evidenceSchema.safeParse({ line: item.line, quote });
    if (!evidenceResult.success) {
      throw new ProviderFailure(
        "MALFORMED_OUTPUT",
        "Workers AI returned an invalid evidence line reference.",
        { cause: evidenceResult.error },
      );
    }

    return {
      text: item.text,
      category,
      evidence: evidenceResult.data,
    };
  };

  const mustHave = requirements.mustHave.map((item) =>
    toRequirement(item, "must-have"),
  );

  const niceToHave = requirements.niceToHave.map((item) =>
    toRequirement(item, "nice-to-have"),
  );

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
