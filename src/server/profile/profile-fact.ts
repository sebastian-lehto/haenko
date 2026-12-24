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

export const SKILL_EXPERIENCE_SOURCES = [
  "studies",
  "team_projects",
  "personal_projects",
  "work_experience",
  "self_learning",
] as const;

export const EDUCATION_LEVELS = [
  "Upper secondary",
  "Vocational qualification",
  "Bachelor's degree",
  "Master's degree",
  "Doctoral degree",
  "Other",
] as const;

export const LANGUAGE_LEVELS = [
  "Native",
  "Fluent",
  "Advanced",
  "Intermediate",
  "Basic",
  "Beginner",
] as const;

export const EDUCATION_STATUSES = ["ongoing", "graduated"] as const;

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
  .strict()
  .superRefine((fact, context) => {
    const metadata = fact.structuredMetadata;
    const hasText = (key: string) =>
      typeof metadata[key] === "string" && metadata[key].trim().length > 0;
    const issue = (key: string, message: string) =>
      context.addIssue({
        code: "custom",
        path: ["structuredMetadata", key],
        message,
      });

    if (fact.category === "skills") {
      const strength = metadata.skillStrength;
      if (typeof strength !== "number" || !Number.isInteger(strength) || strength < 1 || strength > 10) {
        issue("skillStrength", "Choose a strength from 1 to 10.");
      }
      const sources = metadata.experienceSources;
      if (
        !Array.isArray(sources) ||
        sources.length === 0 ||
        sources.some((source) => !SKILL_EXPERIENCE_SOURCES.includes(source as (typeof SKILL_EXPERIENCE_SOURCES)[number]))
      ) {
        issue("experienceSources", "Choose at least one experience source.");
      }
    }

    if (fact.category === "projects") {
      for (const key of ["projectName", "descriptionFi", "descriptionEn"]) {
        if (!hasText(key)) issue(key, "This project field is required.");
      }
      const repositoryUrl = metadata.repositoryUrl;
      if (typeof repositoryUrl === "string" && repositoryUrl.trim()) {
        try {
          const url = new URL(repositoryUrl);
          if (url.protocol !== "https:" && url.protocol !== "http:") {
            issue("repositoryUrl", "Use an HTTP or HTTPS repository link.");
          }
        } catch {
          issue("repositoryUrl", "Enter a valid repository link.");
        }
      }
    }

    if (fact.category === "education") {
      if (!hasText("institution")) issue("institution", "Enter an institution.");
      if (
        typeof metadata.educationLevel !== "string" ||
        !EDUCATION_LEVELS.includes(metadata.educationLevel as (typeof EDUCATION_LEVELS)[number])
      ) {
        issue("educationLevel", "Choose an education level.");
      }
    }

    if (fact.category === "languages") {
      if (!hasText("languageName")) issue("languageName", "Enter a language.");
      if (
        typeof metadata.languageLevel !== "string" ||
        !LANGUAGE_LEVELS.includes(metadata.languageLevel as (typeof LANGUAGE_LEVELS)[number])
      ) {
        issue("languageLevel", "Choose a proficiency level.");
      }
    }
  });

export type ProfileFactInput = z.infer<typeof profileFactInputSchema>;

export interface ProfileFact extends ProfileFactInput {
  id: string;
  languageReview: "current" | "needs_review";
  createdAt: string;
  updatedAt: string;
}
