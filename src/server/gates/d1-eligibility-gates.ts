import "server-only";

import type { GateConfig, GateConfigMap } from "../analysis/types";
import { DEFAULT_GATE_CONFIG, emptyGateConfigMap } from "../analysis/defaults";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success?: boolean }>;
}

export interface D1EligibilityGatesDatabase {
  prepare(query: string): D1Statement;
}

interface GateRow {
  id: string;
  user_id: string;
  gate_type: string;
  enabled: number;
  mode: string;
  config: string;
  version: number;
  created_at: string;
  updated_at: string;
}

function mapRow(row: GateRow): GateConfig {
  return {
    enabled: row.enabled === 1,
    mode: row.mode as "hard_reject" | "warning",
    values: row.config ? JSON.parse(row.config) : {},
  };
}

export class D1EligibilityGates {
  constructor(private readonly database: D1EligibilityGatesDatabase) {}

  async get(userId: string): Promise<GateConfigMap> {
    const rows = await this.database
      .prepare(
        `
          SELECT gate_type, enabled, mode, config
          FROM eligibility_gates
          WHERE user_id = ?
          ORDER BY version ASC, gate_type
        `,
      )
      .bind(userId)
      .all<GateRow>();

    const map = emptyGateConfigMap();
    for (const row of rows.results) {
      const type = row.gate_type as keyof GateConfigMap;
      if (type in map) {
        map[type] = mapRow(row);
      }
    }

    return map;
  }

  async set(
    userId: string,
    gateConfig: GateConfigMap,
  ): Promise<GateConfigMap> {
    const now = new Date().toISOString();
    const existing = await this.database
      .prepare(
        `SELECT MAX(version) as maxVersion FROM eligibility_gates WHERE user_id = ?`,
      )
      .bind(userId)
      .first<{ maxVersion: number | null }>();

    const version = (existing?.maxVersion ?? 0) + 1;

    for (const [type, config] of Object.entries(gateConfig)) {
      await this.database
        .prepare(
          `
            INSERT INTO eligibility_gates (
              id,
              user_id,
              gate_type,
              enabled,
              mode,
              config,
              version,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .bind(
          crypto.randomUUID(),
          userId,
          type,
          config.enabled ? 1 : 0,
          config.mode,
          JSON.stringify(config.values ?? {}),
          version,
          now,
          now,
        )
        .run();
    }

    return gateConfig;
  }

  async seedIfEmpty(userId: string): Promise<GateConfigMap> {
    const hasExplicit = await this.database
      .prepare(`SELECT 1 FROM eligibility_gates WHERE user_id = ? LIMIT 1`)
      .bind(userId)
      .first<{ dummy: number }>();

    if (hasExplicit) {
      return this.get(userId);
    }

    await this.set(userId, DEFAULT_GATE_CONFIG);
    return DEFAULT_GATE_CONFIG;
  }
}
