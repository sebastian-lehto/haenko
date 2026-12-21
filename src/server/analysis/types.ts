import { z } from "zod";

export const ANALYSIS_INPUT_MAX_CHARS = 30_000;

export const analysisInputSchema = z.object({
  adText: z.string().min(1).max(ANALYSIS_INPUT_MAX_CHARS),
});

export type AnalysisInput = z.infer<typeof analysisInputSchema>;

export const arrangementSchema = z.enum([
  "remote",
  "hybrid",
  "onsite",
  "unclear",
]);
export type Arrangement = z.infer<typeof arrangementSchema>;

export const senioritySchema = z.enum([
  "junior",
  "mid",
  "senior",
  "lead",
  "unclear",
]);
export type Seniority = z.infer<typeof senioritySchema>;

export const roleTypeSchema = z.enum(["software", "non-software", "unclear"]);
export type RoleType = z.infer<typeof roleTypeSchema>;

export const applicationLanguageSchema = z.enum(["fi", "en", "mixed", "unclear"]);
export type ApplicationLanguage = z.infer<typeof applicationLanguageSchema>;

export const evidenceSchema = z.object({
  line: z.number().int().positive(),
  quote: z.string().min(1).max(500),
});
export type Evidence = z.infer<typeof evidenceSchema>;

export const requirementSchema = z.object({
  text: z.string().min(1).max(500),
  category: z.enum(["must-have", "nice-to-have"]),
  evidence: evidenceSchema,
});
export type Requirement = z.infer<typeof requirementSchema>;

export const extractedAdSchema = z.object({
  employer: z.string().max(200).nullable(),
  title: z.string().max(200).nullable(),
  location: z.string().max(200).nullable(),
  arrangement: arrangementSchema,
  seniority: senioritySchema,
  roleType: roleTypeSchema,
  mustHave: z.array(requirementSchema).max(50),
  niceToHave: z.array(requirementSchema).max(50),
  technologies: z.array(z.string().max(100)).max(50),
  languages: z.array(z.string().max(100)).max(20),
  applicationLanguage: applicationLanguageSchema,
  redFlags: z.array(z.string().max(200)).max(20),
});
export type ExtractedAd = z.infer<typeof extractedAdSchema>;

export const gateTypeSchema = z.enum([
  "location",
  "seniority",
  "roleType",
  "professionalExperience",
  "language",
]);
export type GateType = z.infer<typeof gateTypeSchema>;

export const gateModeSchema = z.enum(["hard_reject", "warning"]);
export type GateMode = z.infer<typeof gateModeSchema>;

export const gateConfigSchema = z.object({
  enabled: z.boolean(),
  mode: gateModeSchema,
  values: z.object({
    targetCities: z.array(z.string().min(1).max(100)).max(20).optional(),
  }).strict().default({}),
});
export type GateConfig = z.infer<typeof gateConfigSchema>;

export const gateConfigMapSchema = z.object({
  location: gateConfigSchema,
  seniority: gateConfigSchema,
  roleType: gateConfigSchema,
  professionalExperience: gateConfigSchema,
  language: gateConfigSchema,
}).strict();

export const gateResultSchema = z.object({
  type: gateTypeSchema,
  enabled: z.boolean(),
  mode: gateModeSchema,
  outcome: z.enum(["none", "warning", "hardReject"]),
  evidence: evidenceSchema.nullable(),
  detail: z.string().max(500),
});
export type GateResult = z.infer<typeof gateResultSchema>;

export const matchCreditSchema = z.enum([
  "met",
  "partial",
  "project",
  "missing",
]);
export type MatchCredit = z.infer<typeof matchCreditSchema>;

export const matchedRequirementSchema = z.object({
  requirement: requirementSchema,
  credit: matchCreditSchema,
  profileFactId: z.string().nullable(),
  explanation: z.string().max(500),
});
export type MatchedRequirement = z.infer<typeof matchedRequirementSchema>;

export const scoringResultSchema = z.object({
  mustHaveCoverage: z.number().min(0).max(1),
  niceToHaveCoverage: z.number().min(0).max(1),
  score: z.number().min(0).max(100),
  matchedRequirements: z.array(matchedRequirementSchema),
});
export type ScoringResult = z.infer<typeof scoringResultSchema>;

export const verdictSchema = z.enum(["apply", "maybe", "skip"]);
export type Verdict = z.infer<typeof verdictSchema>;

export const atsKeywordSchema = z.object({
  keyword: z.string().max(100),
  canonical: z.string().max(100),
  classification: z.enum([
    "supported",
    "partial",
    "unsupported",
    "ambiguous",
  ]),
  profileFactId: z.string().nullable(),
  evidence: z.string().max(500),
});
export type AtsKeyword = z.infer<typeof atsKeywordSchema>;

export const analysisResultSchema = z.object({
  extracted: extractedAdSchema,
  gates: z.array(gateResultSchema),
  scoring: scoringResultSchema,
  verdict: verdictSchema,
  atsKeywords: z.array(atsKeywordSchema),
});
export type AnalysisResult = z.infer<typeof analysisResultSchema>;

export interface ProfileFactRef {
  id: string;
  textFi: string;
  textEn: string;
  category: string;
  approval: string;
  skillLevel: string | null;
  experienceType: string | null;
  ownership: string | null;
  structuredMetadata: Record<string, unknown>;
}

export interface CulturePreferences {
  smallTeam: boolean;
  meaningfulImpact: boolean;
  responsibilityOwnership: boolean;
  productionMaintenance: boolean;
  collaboration: boolean;
  autonomy: boolean;
  clearCommunication: boolean;
  weights: Record<string, number>;
}

export const culturePreferencesSchema = z.object({
  smallTeam: z.boolean(),
  meaningfulImpact: z.boolean(),
  responsibilityOwnership: z.boolean(),
  productionMaintenance: z.boolean(),
  collaboration: z.boolean(),
  autonomy: z.boolean(),
  clearCommunication: z.boolean(),
  weights: z.record(z.string(), z.number().min(0).max(3)),
}).strict();

export interface GateConfigMap {
  location: GateConfig;
  seniority: GateConfig;
  roleType: GateConfig;
  professionalExperience: GateConfig;
  language: GateConfig;
}

export interface ScoringConfig {
  mustHaveWeight: number;
  niceToHaveWeight: number;
  applyThreshold: number;
  maybeThreshold: number;
  creditMet: number;
  creditPartial: number;
  creditProject: number;
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  mustHaveWeight: 80,
  niceToHaveWeight: 20,
  applyThreshold: 70,
  maybeThreshold: 50,
  creditMet: 1.0,
  creditPartial: 0.5,
  creditProject: 0.25,
};
