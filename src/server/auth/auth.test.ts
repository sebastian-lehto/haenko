import { readFileSync } from "node:fs";

import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createAuth } from "./auth";
import { requireOwner } from "./require-owner";

const schemaSql = readFileSync(
  new URL("../../../migrations/0002_app_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");
const authSchemaSql = readFileSync(
  new URL("../../../migrations/0003_auth_schema.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");

describe("Better Auth D1 integration", () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare({
      workers: [
        {
          config: {
            name: "auth-test",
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
  });

  afterAll(async () => {
    if (miniflare) {
      await miniflare.dispose();
    }
  });

  it("reads a session from the D1 auth schema", async () => {
    const database = await miniflare.getD1Database("DB");
    const environment = {
      DB: database,
      BETTER_AUTH_SECRET: "test-secret-at-least-32-characters",
      BETTER_AUTH_URL: "http://localhost:3000",
      GOOGLE_CLIENT_ID: "test-client",
      GOOGLE_CLIENT_SECRET: "test-secret",
      OWNER_EMAIL: "sebastian.lehto@gmail.com",
    };
    const auth = createAuth(environment);

    await expect(
      auth.api.getSession({
        headers: new Headers(),
      }),
    ).resolves.toBeNull();

    await expect(
      requireOwner(
        new Request("http://localhost:3000/api/profile"),
        environment,
      ),
    ).resolves.toBeNull();
  });
});
