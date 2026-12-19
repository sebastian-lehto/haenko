import { z } from "zod";

export const PROFILE_CATEGORIES = [
  "education",
  "skills",
  "projects",
  "work_experience",
  "languages",
  "working_practices",
] as const;

export const SKILL_LEVELS = [
  "professional",
  "project",
  "coursework",
  "exposure",
] as const;

export const EXPERIENCE_TYPES = [
  "paid_software",
  "paid_other",
  "personal_project",
  "team_project",
  "studies",
] as const;

export const OWNERSHIP_TYPES = ["mine", "team", "unclear"] as const;

export const profileFactInputSchema = z
  .object({
    category: z.enum(PROFILE_CATEGORIES),
    textFi: z.string().trim().min(1).max(1_000),
    textEn: z.string().trim().min(1).max(1_000),
    approval: z.enum(["draft", "approved", "rejected"]),
    skillLevel: z.enum(SKILL_LEVELS).nullable(),
    experienceType: z.enum(EXPERIENCE_TYPES).nullable(),
    ownership: z.enum(OWNERSHIP_TYPES).nullable(),
    structuredMetadata: z.record(z.string(), z.unknown()),
  })
  .strict();

export type ProfileFactInput = z.infer<typeof profileFactInputSchema>;

export interface ProfileFact extends ProfileFactInput {
  id: string;
  languageReview: "current" | "needs_review";
  createdAt: string;
  updatedAt: string;
}
