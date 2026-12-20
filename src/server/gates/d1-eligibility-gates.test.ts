import { readFileSync } from "node:fs";

import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { D1EligibilityGates } from "./d1-eligibility-gates";
import { DEFAULT_GATE_CONFIG } from "../analysis/defaults";

const schemaSql = readFileSync(
  new URL("../../../migrations/0002_app_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");

describe("D1 eligibility gates", () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare({
      workers: [
        {
          config: {
            name: "gates-test",
            compatibilityDate: "2026-12-19",
            manifest: {
              mainModule: "index.js",
              modulesRoot: process.cwd(),
              modules: {
                "index.js": {
                  type: "esm",
                  contents: `export default { fetch() { return new Response("ok"); } };`,
                },
              },
            },
            env: { DB: { type: "d1", id: "DB" } },
          },
        },
      ],
    });

    await miniflare.ready;
    const database = await miniflare.getD1Database("DB");
    await database.prepare(schemaSql).run();

    await database
      .prepare(
        `INSERT INTO users (id, auth_subject, email, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        "owner",
        "auth-owner",
        "owner@example.invalid",
        "active",
        "2026-12-19T00:00:00Z",
        "2026-12-19T00:00:00Z",
      )
      .run();
  });

  afterAll(async () => {
    if (miniflare) {
      await miniflare.dispose();
    }
  });

  it("returns defaults when no gates exist and seeds them", async () => {
    const database = await miniflare.getD1Database("DB");
    const repo = new D1EligibilityGates(database);

    const gates = await repo.seedIfEmpty("owner");
    expect(gates.seniority.enabled).toBe(true);
    expect(gates.seniority.mode).toBe("hard_reject");
    expect(gates.location.enabled).toBe(true);

    const again = await repo.seedIfEmpty("owner");
    expect(again).toEqual(gates);
  });

  it("updates and returns gate config", async () => {
    const database = await miniflare.getD1Database("DB");
    const repo = new D1EligibilityGates(database);

    await repo.seedIfEmpty("owner");
    await repo.set("owner", {
      ...DEFAULT_GATE_CONFIG,
      seniority: { enabled: false, mode: "warning", values: {} },
    });

    const latest = await repo.get("owner");
    expect(latest.seniority.enabled).toBe(false);
    expect(latest.location.enabled).toBe(true);
  });
});
