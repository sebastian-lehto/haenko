import { readFileSync } from "node:fs";

import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { D1ProfileFacts } from "./d1-profile-facts";

const schemaSql = readFileSync(
  new URL("../../../migrations/0002_app_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");
const authSchemaSql = readFileSync(
  new URL("../../../migrations/0003_auth_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");

describe("D1 profile facts", () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare({
      workers: [
        {
          config: {
            name: "profile-test",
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

    for (const userId of ["owner", "other", "empty"]) {
      await database
        .prepare(
          `
            INSERT INTO users (
              id,
              auth_subject,
              email,
              status,
              name,
              email_verified,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
        )
        .bind(
          userId,
          userId,
          `${userId}@example.invalid`,
          "active",
          userId,
          1,
          "2026-12-19T00:00:00Z",
          "2026-12-19T00:00:00Z",
        )
        .run();
    }
  });

  afterAll(async () => {
    if (miniflare) {
      await miniflare.dispose();
    }
  });

  it("keeps facts owner-scoped and seeds only an empty owner", async () => {
    const database = await miniflare.getD1Database("DB");
    const repository = new D1ProfileFacts(database);
    const fact = {
      category: "skills" as const,
      textFi: "React",
      textEn: "React",
      approval: "draft" as const,
      skillLevel: "project" as const,
      experienceType: "personal_project" as const,
      ownership: "mine" as const,
      structuredMetadata: { technology: "React" },
    };

    await repository.create("owner", "owner-react", fact);
    await repository.create("other", "other-react", fact);

    await expect(repository.list("owner")).resolves.toMatchObject([
      { id: "owner-react" },
    ]);

    await expect(
      repository.seedIfEmpty("owner", [["seed-react", fact]]),
    ).resolves.toHaveLength(1);

    await expect(
      repository.seedIfEmpty("other", [["seed-react", fact]]),
    ).resolves.toHaveLength(1);

    await expect(
      repository.seedIfEmpty("empty", [["seed-react", fact]]),
    ).resolves.toMatchObject([{ id: "seed-react" }]);
  });

  it("marks alternate-language edits for review", async () => {
    const database = await miniflare.getD1Database("DB");
    const repository = new D1ProfileFacts(database);
    const fact = {
      category: "skills" as const,
      textFi: "React",
      textEn: "React",
      approval: "draft" as const,
      skillLevel: "project" as const,
      experienceType: "personal_project" as const,
      ownership: "mine" as const,
      structuredMetadata: {},
    };

    await repository.create("owner", "language-review", fact);
    await expect(
      repository.update("owner", "language-review", {
        ...fact,
        textFi: "React ja TypeScript",
      }),
    ).resolves.toMatchObject({
      languageReview: "needs_review",
    });
  });

  it("adds approved profile polish facts once to a non-empty profile", async () => {
    const database = await miniflare.getD1Database("DB");
    const repository = new D1ProfileFacts(database);
    const baseFact = {
      category: "skills" as const,
      textFi: "React",
      textEn: "React",
      approval: "approved" as const,
      skillLevel: "project" as const,
      experienceType: "personal_project" as const,
      ownership: "mine" as const,
      structuredMetadata: {},
    };
    await repository.create("owner", "owner-polish-base", baseFact);

    const first = await repository.seedMissing("owner", [
      ["automation", { ...baseFact, textFi: "Automaatio", textEn: "Automation" }],
    ]);
    const second = await repository.seedMissing("owner", [
      ["automation", { ...baseFact, textFi: "Automaatio", textEn: "Automation" }],
    ]);

    expect(first.filter((fact) => fact.textEn === "Automation")).toHaveLength(1);
    expect(second.filter((fact) => fact.textEn === "Automation")).toHaveLength(1);
  });
});
