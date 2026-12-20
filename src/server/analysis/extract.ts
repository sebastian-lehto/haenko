import "server-only";

import { z } from "zod";

import type { AiProvider, AiProviderRequest } from "../ai/provider";
import { ProviderFailure } from "../ai/provider";
import type {
  Arrangement,
  ApplicationLanguage,
  ExtractedAd,
  Requirement,
  RoleType,
  Seniority,
} from "./types";
import {
  applicationLanguageSchema,
  arrangementSchema,
  evidenceSchema,
  roleTypeSchema,
  senioritySchema,
} from "./types";

const PERMISSIVE_EVIDENCE_SCHEMA = z
  .object({
    line: z.number().int().positive().optional(),
    quote: z.string().min(1).max(500).optional(),
  })
  .passthrough();

const PERMISSIVE_REQUIREMENT_SCHEMA = z
  .object({
    text: z.string().min(1).max(500),
    evidence: PERMISSIVE_EVIDENCE_SCHEMA.optional(),
  })
  .passthrough();

export const extractionRequestSchema = z
  .object({
    employer: z.string().max(200).nullable().optional(),
    title: z.string().max(200).nullable().optional(),
    location: z.string().max(200).nullable().optional(),
    arrangement: z.string().max(30).optional(),
    seniority: z.string().max(30).optional(),
    roleType: z.string().max(30).optional(),
    mustHave: z.array(PERMISSIVE_REQUIREMENT_SCHEMA).max(50).optional(),
    niceToHave: z.array(PERMISSIVE_REQUIREMENT_SCHEMA).max(50).optional(),
    technologies: z.array(z.string().max(100)).max(50).optional(),
    languages: z.array(z.string().max(100)).max(20).optional(),
    applicationLanguage: z.string().max(30).optional(),
    redFlags: z.array(z.string().max(200)).max(20).optional(),
  })
  .passthrough();

export interface ExtractionResult {
  extracted: ExtractedAd;
  droppedRequirements: number;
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

function toRequirement(
  value: unknown,
  category: Requirement["category"],
): Requirement | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  const text = typeof obj.text === "string" ? obj.text.trim() : "";
  if (text.length === 0) return null;

  const evidence = obj.evidence as Record<string, unknown> | undefined;
  const line = typeof evidence?.line === "number" ? evidence.line : undefined;
  const quote = typeof evidence?.quote === "string" ? evidence.quote : undefined;

  if (line === undefined || quote === undefined) return null;

  const evidenceResult = evidenceSchema.safeParse({ line, quote });
  if (!evidenceResult.success) return null;

  return {
    text,
    category,
    evidence: evidenceResult.data,
  };
}

export function normalizeExtraction(
  value: unknown,
): ExtractionResult {
  if (typeof value !== "object" || value === null) {
    return {
      extracted: {
        employer: null,
        title: null,
        location: null,
        arrangement: "unclear",
        seniority: "unclear",
        roleType: "unclear",
        mustHave: [],
        niceToHave: [],
        technologies: [],
        languages: [],
        applicationLanguage: "unclear",
        redFlags: [],
      },
      droppedRequirements: 0,
    };
  }

  const obj = value as Record<string, unknown>;
  const rawMustHave = Array.isArray(obj.mustHave) ? obj.mustHave : [];
  const rawNiceToHave = Array.isArray(obj.niceToHave) ? obj.niceToHave : [];

  const mustHave = rawMustHave
    .map((item) => toRequirement(item, "must-have"))
    .filter((r): r is Requirement => r !== null);
  const niceToHave = rawNiceToHave
    .map((item) => toRequirement(item, "nice-to-have"))
    .filter((r): r is Requirement => r !== null);

  const rawCount = [...rawMustHave, ...rawNiceToHave].length;
  const droppedRequirements = rawCount - mustHave.length - niceToHave.length;

  return {
    extracted: {
      employer: typeof obj.employer === "string" ? obj.employer.slice(0, 200) : null,
      title: typeof obj.title === "string" ? obj.title.slice(0, 200) : null,
      location: typeof obj.location === "string" ? obj.location.slice(0, 200) : null,
      arrangement: toArrangement(typeof obj.arrangement === "string" ? obj.arrangement : undefined),
      seniority: toSeniority(typeof obj.seniority === "string" ? obj.seniority : undefined),
      roleType: toRoleType(typeof obj.roleType === "string" ? obj.roleType : undefined),
      mustHave,
      niceToHave,
      technologies: toArray(obj.technologies, 50),
      languages: toArray(obj.languages, 20),
      applicationLanguage: toApplicationLanguage(
        typeof obj.applicationLanguage === "string" ? obj.applicationLanguage : undefined,
      ),
      redFlags: toArray(obj.redFlags, 20),
    },
    droppedRequirements,
  };
}

export function isEmptyExtraction(extracted: ExtractedAd): boolean {
  return (
    extracted.employer === null &&
    extracted.title === null &&
    extracted.location === null &&
    extracted.arrangement === "unclear" &&
    extracted.seniority === "unclear" &&
    extracted.roleType === "unclear" &&
    extracted.mustHave.length === 0 &&
    extracted.niceToHave.length === 0 &&
    extracted.technologies.length === 0 &&
    extracted.languages.length === 0 &&
    extracted.applicationLanguage === "unclear" &&
    extracted.redFlags.length === 0
  );
}

const EMPTY_EXTRACTION_FEEDBACK_SUFFIX = `
The previous extraction returned no usable fields. The advertisement is real and
contains a job title, location, requirements, and technologies. Extract at least
the title, location, arrangement, seniority, roleType, and mustHave/niceToHave
requirements. Every requirement must include an "evidence" object with a
1-based "line" number and an exact verbatim "quote" from that line. Return a
complete JSON object; do not return an empty object or omit fields.
`.trim();

async function requestExtraction(
  provider: AiProvider,
  prompt: string,
  schema: z.ZodType,
): Promise<unknown> {
  const request: AiProviderRequest<unknown> = {
    prompt,
    schema,
    timeoutMs: 15_000,
  };
  return provider.generateJson<unknown>(request);
}

export async function extractAd(
  provider: AiProvider,
  prompt: string,
  maxRetries = 2,
): Promise<ExtractedAd> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const raw = await requestExtraction(provider, prompt, extractionRequestSchema);
      const { extracted } = normalizeExtraction(raw);

      if (isEmptyExtraction(extracted)) {
        const emptyError = new ProviderFailure(
          "MALFORMED_OUTPUT",
          "Extraction returned no usable advertisement fields.",
        );
        throw emptyError;
      }

      return extracted;
    } catch (cause) {
      lastError = cause;
      if (cause instanceof ProviderFailure) {
        const feedbackSuffix =
          cause.message.includes("no usable advertisement fields")
            ? EMPTY_EXTRACTION_FEEDBACK_SUFFIX
            : `\n\nYour previous response was rejected by the output schema:\n${cause instanceof Error ? cause.message : String(cause)}\nReturn a JSON object that conforms to the schema. Every requirement must include an "evidence" object with a 1-based "line" number and an exact verbatim "quote" from that line. Do not omit required fields; use null for unknown text and "unclear" for unknown enums.`;

        const feedback = `${prompt}${feedbackSuffix}`;

        try {
          const raw = await requestExtraction(provider, feedback, extractionRequestSchema);
          const { extracted } = normalizeExtraction(raw);
          if (!isEmptyExtraction(extracted)) {
            return extracted;
          }
          lastError = new ProviderFailure(
            "MALFORMED_OUTPUT",
            "Retry extraction returned no usable advertisement fields.",
          );
        } catch (retryCause) {
          lastError = retryCause;
        }
      }
    }
  }

  throw new ProviderFailure(
    "MALFORMED_OUTPUT",
    `Workers AI could not extract a valid advertisement after retries. Last error code: ${lastError instanceof ProviderFailure ? lastError.code : "unknown"}, message: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
    { cause: lastError },
  );
}
