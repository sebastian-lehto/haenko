import { readFileSync } from "node:fs";

import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { D1Preferences } from "./d1-preferences";
import { DEFAULT_CULTURE_PREFERENCES } from "../analysis/defaults";

const schemaSql = readFileSync(
  new URL("../../../migrations/0002_app_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");

describe("D1 preferences", () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare({
      workers: [
        {
          config: {
            name: "preferences-test",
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

  it("returns defaults when no preferences exist and seeds them", async () => {
    const database = await miniflare.getD1Database("DB");
    const repo = new D1Preferences(database);

    const prefs = await repo.seedIfEmpty("owner");
    expect(prefs.smallTeam).toBe(true);
    expect(prefs.weights.smallTeam).toBe(1);

    const again = await repo.seedIfEmpty("owner");
    expect(again).toEqual(prefs);
  });

  it("updates and returns the latest version", async () => {
    const database = await miniflare.getD1Database("DB");
    const repo = new D1Preferences(database);

    await repo.seedIfEmpty("owner");
    await repo.set("owner", {
      ...DEFAULT_CULTURE_PREFERENCES,
      smallTeam: false,
      weights: { ...DEFAULT_CULTURE_PREFERENCES.weights, smallTeam: 5 },
    });

    const latest = await repo.get("owner");
    expect(latest.smallTeam).toBe(false);
    expect(latest.weights.smallTeam).toBe(5);
  });
});
