import { z } from "zod";
import { analysisResultSchema } from "../analysis/types";

const optionalHttpUrl = z.string().trim().max(2_048).nullable().optional().transform((value) => value || null).refine((value) => {
  if (value === null) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}, "Enter an HTTP or HTTPS URL.");

export const createApplicationSchema = z.object({
  displayTitle: z.string().trim().min(1).max(200),
  jobAdUrl: optionalHttpUrl,
  advertisementText: z.string().min(1).max(30_000),
  analysis: analysisResultSchema,
  coverLetter: z.string().max(20_000).nullable().optional().transform((value) => value || null),
  coverLetterLanguage: z.enum(["fi", "en"]).nullable().optional().transform((value) => value ?? null),
}).strict();

export const updateApplicationSchema = z.object({
  displayTitle: z.string().trim().min(1).max(200),
  jobAdUrl: optionalHttpUrl,
  coverLetter: z.string().max(20_000).nullable().optional().transform((value) => value || null),
  coverLetterLanguage: z.enum(["fi", "en"]).nullable().optional().transform((value) => value ?? null),
}).strict();

export type SavedApplication = {
  id: string;
  displayTitle: string;
  jobAdUrl: string | null;
  advertisementText: string;
  analysis: z.infer<typeof analysisResultSchema>;
  coverLetter: string | null;
  coverLetterLanguage: "fi" | "en" | null;
  createdAt: string;
  updatedAt: string;
};

export type SavedApplicationSummary = Pick<SavedApplication,
  "id" | "displayTitle" | "jobAdUrl" | "coverLetterLanguage" | "createdAt" | "updatedAt"
> & {
  employer: string | null;
  jobTitle: string | null;
  verdict: SavedApplication["analysis"]["verdict"];
  score: number;
};

export interface ApplicationStatement {
  bind(...values: unknown[]): ApplicationStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success?: boolean; meta?: { changes?: number } }>;
}

export interface ApplicationDatabase {
  prepare(query: string): ApplicationStatement;
}

type ApplicationRow = {
  id: string;
  display_title: string;
  job_ad_url: string | null;
  advertisement_text: string;
  analysis_json: string;
  cover_letter: string | null;
  cover_letter_language: "fi" | "en" | null;
  created_at: string;
  updated_at: string;
};

function fromRow(row: ApplicationRow): SavedApplication {
  return {
    id: row.id,
    displayTitle: row.display_title,
    jobAdUrl: row.job_ad_url,
    advertisementText: row.advertisement_text,
    analysis: analysisResultSchema.parse(JSON.parse(row.analysis_json)),
    coverLetter: row.cover_letter,
    coverLetterLanguage: row.cover_letter_language,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class D1SavedApplications {
  constructor(private readonly database: ApplicationDatabase) {}

  async list(userId: string): Promise<SavedApplicationSummary[]> {
    const result = await this.database.prepare(`
      SELECT id, display_title, job_ad_url, cover_letter_language, created_at,
        updated_at, analysis_json
      FROM saved_applications
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
    `).bind(userId).all<Omit<ApplicationRow, "advertisement_text" | "cover_letter">>();

    return result.results.map((row) => {
      const analysis = analysisResultSchema.parse(JSON.parse(row.analysis_json));
      return {
        id: row.id,
        displayTitle: row.display_title,
        jobAdUrl: row.job_ad_url,
        coverLetterLanguage: row.cover_letter_language,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        employer: analysis.extracted.employer,
        jobTitle: analysis.extracted.title,
        verdict: analysis.verdict,
        score: analysis.scoring.score,
      };
    });
  }

  async get(userId: string, id: string): Promise<SavedApplication | null> {
    const row = await this.database.prepare(`
      SELECT id, display_title, job_ad_url, advertisement_text, analysis_json,
        cover_letter, cover_letter_language, created_at, updated_at
      FROM saved_applications
      WHERE user_id = ? AND id = ?
    `).bind(userId, id).first<ApplicationRow>();
    return row ? fromRow(row) : null;
  }

  async create(userId: string, input: z.infer<typeof createApplicationSchema>): Promise<SavedApplication> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await this.database.prepare(`
      INSERT INTO saved_applications (
        id, user_id, display_title, job_ad_url, advertisement_text, analysis_json,
        cover_letter, cover_letter_language, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id,
      userId,
      input.displayTitle,
      input.jobAdUrl,
      input.advertisementText,
      JSON.stringify(input.analysis),
      input.coverLetter,
      input.coverLetterLanguage,
      now,
      now,
    ).run();
    const saved = await this.get(userId, id);
    if (!saved) throw new Error("Saved application could not be loaded after insert.");
    return saved;
  }

  async update(userId: string, id: string, input: z.infer<typeof updateApplicationSchema>): Promise<SavedApplication | null> {
    const now = new Date().toISOString();
    const result = await this.database.prepare(`
      UPDATE saved_applications
      SET display_title = ?, job_ad_url = ?, cover_letter = ?,
        cover_letter_language = ?, updated_at = ?
      WHERE user_id = ? AND id = ?
    `).bind(
      input.displayTitle,
      input.jobAdUrl,
      input.coverLetter,
      input.coverLetterLanguage,
      now,
      userId,
      id,
    ).run();
    if (result.meta?.changes === 0) return null;
    return this.get(userId, id);
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const result = await this.database.prepare(
      "DELETE FROM saved_applications WHERE user_id = ? AND id = ?",
    ).bind(userId, id).run();
    return (result.meta?.changes ?? 0) > 0;
  }
}
