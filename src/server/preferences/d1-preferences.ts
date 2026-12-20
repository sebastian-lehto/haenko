import "server-only";

import type { CulturePreferences } from "../analysis/types";
import { DEFAULT_CULTURE_PREFERENCES } from "../analysis/defaults";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success?: boolean }>;
}

export interface D1PreferencesDatabase {
  prepare(query: string): D1Statement;
}

interface PreferencesRow {
  id: string;
  user_id: string;
  culture_preferences: string;
  weights: string;
  version: number;
  created_at: string;
  updated_at: string;
}

function mapRow(row: PreferencesRow): CulturePreferences {
  return {
    ...DEFAULT_CULTURE_PREFERENCES,
    ...JSON.parse(row.culture_preferences),
    weights: {
      ...DEFAULT_CULTURE_PREFERENCES.weights,
      ...JSON.parse(row.weights),
    },
  };
}

export class D1Preferences {
  constructor(private readonly database: D1PreferencesDatabase) {}

  async get(userId: string): Promise<CulturePreferences> {
    const row = await this.database
      .prepare(
        `
          SELECT culture_preferences, weights
          FROM preferences
          WHERE user_id = ?
          ORDER BY version DESC
          LIMIT 1
        `,
      )
      .bind(userId)
      .first<PreferencesRow>();

    if (!row) {
      return { ...DEFAULT_CULTURE_PREFERENCES };
    }

    return mapRow(row);
  }

  async set(
    userId: string,
    preferences: CulturePreferences,
  ): Promise<CulturePreferences> {
    const now = new Date().toISOString();
    const existing = await this.database
      .prepare(
        `
          SELECT MAX(version) as maxVersion
          FROM preferences
          WHERE user_id = ?
        `,
      )
      .bind(userId)
      .first<{ maxVersion: number | null }>();

    const version = (existing?.maxVersion ?? 0) + 1;

    await this.database
      .prepare(
        `
          INSERT INTO preferences (
            id,
            user_id,
            culture_preferences,
            weights,
            version,
            created_at,
            updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
      )
      .bind(
        crypto.randomUUID(),
        userId,
        JSON.stringify(preferences),
        JSON.stringify(preferences.weights),
        version,
        now,
        now,
      )
      .run();

    return preferences;
  }

  async seedIfEmpty(userId: string): Promise<CulturePreferences> {
    const existing = await this.get(userId);
    const hasExplicit = await this.database
      .prepare(
        `SELECT 1 FROM preferences WHERE user_id = ? LIMIT 1`,
      )
      .bind(userId)
      .first<{ dummy: number }>();

    if (hasExplicit) {
      return existing;
    }

    await this.set(userId, DEFAULT_CULTURE_PREFERENCES);
    return DEFAULT_CULTURE_PREFERENCES;
  }
}
