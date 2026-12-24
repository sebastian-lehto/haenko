import { readFileSync } from "node:fs";

import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const schemaSql = readFileSync(
  new URL("../../../migrations/0002_app_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");
const authSchemaSql = readFileSync(
  new URL("../../../migrations/0003_auth_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");
const applicationsSchemaSql = readFileSync(
  new URL("../../../migrations/0004_saved_applications.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");

describe("D1 application schema", () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare({
      workers: [
        {
          config: {
            name: "schema-test",
            compatibilityDate: "2026-12-19",
            manifest: {
              mainModule: "index.js",
              modulesRoot: process.cwd(),
              modules: {
                "index.js": {
                  type: "esm",
                  contents: `
                    export default {
                      fetch() {
                        return new Response("ok");
                      },
                    };
                  `,
                },
              },
            },
            env: {
              DB: {
                type: "d1",
                id: "DB",
              },
            },
          },
        },
      ],
    });

    await miniflare.ready;
    const database = await miniflare.getD1Database("DB");
    await database.prepare(schemaSql).run();
    await database.prepare(authSchemaSql).run();
    await database.prepare(applicationsSchemaSql).run();
  });

  afterAll(async () => {
    if (miniflare) {
      await miniflare.dispose();
    }
  });

  it("creates the owner-scoped application tables", async () => {
    const database = await miniflare.getD1Database("DB");
    const result = await database
      .prepare(
        `
          SELECT name
          FROM sqlite_master
          WHERE type = 'table'
          ORDER BY name
        `,
      )
      .all<{ name: string }>();

    expect(result.results.map((row) => row.name)).toEqual([
      "accounts",
      "eligibility_gates",
      "preferences",
      "profile_facts",
      "saved_applications",
      "sessions",
      "usage_ledger",
      "users",
      "verifications",
    ]);
  });

  it("keeps profile facts owner-scoped and validates enum values", async () => {
    const database = await miniflare.getD1Database("DB");
    await database
      .prepare(
        `
          INSERT INTO users (
            id,
            auth_subject,
            email,
            status,
            created_at,
            updated_at
          ) VALUES (?, ?, ?, ?, ?, ?)
        `,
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

    await database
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
        "fact-1",
        "owner",
        "skills",
        "React",
        "React",
        "approved",
        "project",
        "personal_project",
        "mine",
        "current",
        '{"source":"fixture"}',
        "2026-12-19T00:00:00Z",
        "2026-12-19T00:00:00Z",
      )
      .run();

    await expect(
      database
        .prepare(
          "SELECT id FROM profile_facts WHERE user_id = ?",
        )
        .bind("owner")
        .all<{ id: string }>(),
    ).resolves.toMatchObject({
      results: [{ id: "fact-1" }],
    });

    await expect(
      database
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
          "fact-invalid",
          "owner",
          "skills",
          "React",
          "React",
          "approved",
          "invalid",
          "personal_project",
          "mine",
          "current",
          "{}",
          "2026-12-19T00:00:00Z",
          "2026-12-19T00:00:00Z",
        )
        .run(),
    ).rejects.toThrow();
  });
});
