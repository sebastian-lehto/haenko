import "server-only";

import type { ProfileFact, ProfileFactInput } from "./profile-fact";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success?: boolean }>;
}

export interface D1ProfileDatabase {
  prepare(query: string): D1Statement;
}

interface ProfileFactRow {
  id: string;
  category: ProfileFact["category"];
  text_fi: string;
  text_en: string;
  approval: ProfileFact["approval"];
  skill_level: ProfileFact["skillLevel"];
  experience_type: ProfileFact["experienceType"];
  ownership: ProfileFact["ownership"];
  language_review: ProfileFact["languageReview"];
  structured_metadata: string;
  created_at: string;
  updated_at: string;
}

function mapRow(row: ProfileFactRow): ProfileFact {
  return {
    id: row.id,
    category: row.category,
    textFi: row.text_fi,
    textEn: row.text_en,
    approval: row.approval,
    skillLevel: row.skill_level,
    experienceType: row.experience_type,
    ownership: row.ownership,
    languageReview: row.language_review,
    structuredMetadata: JSON.parse(row.structured_metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class D1ProfileFacts {
  constructor(private readonly database: D1ProfileDatabase) {}

  async list(userId: string): Promise<ProfileFact[]> {
    const result = await this.database
      .prepare(
        `
          SELECT
            id,
            category,
            text_fi,
            text_en,
            approval,
            skill_level,
            experience_type,
            ownership,
            language_review,
            structured_metadata,
            created_at,
            updated_at
          FROM profile_facts
          WHERE user_id = ?
          ORDER BY created_at, id
        `,
      )
      .bind(userId)
      .all<ProfileFactRow>();

    return result.results.map(mapRow);
  }

  async seedIfEmpty(
    userId: string,
    seeds: ReadonlyArray<
      readonly [id: string, fact: ProfileFactInput]
    >,
  ): Promise<ProfileFact[]> {
    const existing = await this.list(userId);
    if (existing.length > 0) {
      return existing;
    }

    for (const [id, fact] of seeds) {
      await this.create(userId, id, fact);
    }

    return this.list(userId);
  }

  async seedMissing(
    userId: string,
    seeds: ReadonlyArray<readonly [id: string, fact: ProfileFactInput]>,
  ): Promise<ProfileFact[]> {
    const existingIds = new Set((await this.list(userId)).map((fact) => fact.id));
    for (const [seedId, fact] of seeds) {
      const id = `${userId}-profile-${seedId}`;
      if (existingIds.has(id)) continue;
      const now = new Date().toISOString();
      await this.database
        .prepare(
          `
            INSERT OR IGNORE INTO profile_facts (
              id,
              user_id,
              category,
              text_fi,
              text_en,
              approval,
              skill_level,
              experience_type,
              ownership,
              language_review,
              structured_metadata,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .bind(
          id,
          userId,
          fact.category,
          fact.textFi,
          fact.textEn,
          fact.approval,
          fact.skillLevel,
          fact.experienceType,
          fact.ownership,
          "current",
          JSON.stringify(fact.structuredMetadata),
          now,
          now,
        )
        .run();
      existingIds.add(id);
    }
    return this.list(userId);
  }

  async create(
    userId: string,
    id: string,
    fact: ProfileFactInput,
  ): Promise<ProfileFact> {
    const now = new Date().toISOString();
    await this.database
      .prepare(
        `
          INSERT INTO profile_facts (
            id,
            user_id,
            category,
            text_fi,
            text_en,
            approval,
            skill_level,
            experience_type,
            ownership,
            language_review,
            structured_metadata,
            created_at,
            updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .bind(
        id,
        userId,
        fact.category,
        fact.textFi,
        fact.textEn,
        fact.approval,
        fact.skillLevel,
        fact.experienceType,
        fact.ownership,
        "current",
        JSON.stringify(fact.structuredMetadata),
        now,
        now,
      )
      .run();

    return this.get(userId, id);
  }

  async update(
    userId: string,
    id: string,
    fact: ProfileFactInput,
  ): Promise<ProfileFact> {
    const existing = await this.get(userId, id);
    const languageReview =
      existing.textFi !== fact.textFi &&
      existing.textEn === fact.textEn
        ? "needs_review"
        : existing.textEn !== fact.textEn &&
            existing.textFi === fact.textFi
          ? "needs_review"
          : "current";
    const now = new Date().toISOString();

    await this.database
      .prepare(
        `
          UPDATE profile_facts
          SET
            category = ?,
            text_fi = ?,
            text_en = ?,
            approval = ?,
            skill_level = ?,
            experience_type = ?,
            ownership = ?,
            language_review = ?,
            structured_metadata = ?,
            updated_at = ?
          WHERE user_id = ? AND id = ?
        `,
      )
      .bind(
        fact.category,
        fact.textFi,
        fact.textEn,
        fact.approval,
        fact.skillLevel,
        fact.experienceType,
        fact.ownership,
        languageReview,
        JSON.stringify(fact.structuredMetadata),
        now,
        userId,
        id,
      )
      .run();

    return this.get(userId, id);
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const result = await this.database
      .prepare("DELETE FROM profile_facts WHERE user_id = ? AND id = ?")
      .bind(userId, id)
      .run();

    return "success" in result && result.success === true;
  }

  private async get(userId: string, id: string): Promise<ProfileFact> {
    const row = await this.database
      .prepare(
        `
          SELECT
            id,
            category,
            text_fi,
            text_en,
            approval,
            skill_level,
            experience_type,
            ownership,
            language_review,
            structured_metadata,
            created_at,
            updated_at
          FROM profile_facts
          WHERE user_id = ? AND id = ?
        `,
      )
      .bind(userId, id)
      .first<ProfileFactRow>();

    if (!row) {
      throw new Error("Profile fact not found.");
    }

    return mapRow(row);
  }
}
