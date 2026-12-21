import { readFileSync } from "node:fs";

import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { D1NeuronQuota } from "./d1-quota";

const migrationSql = readFileSync(
  new URL("../../../migrations/0001_ai_usage_quota.sql", import.meta.url),
  "utf8",
).replaceAll("\r", "");

describe("D1 Neuron quota", () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare({
      workers: [
        {
          config: {
            name: "quota-test",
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
    await database.prepare(migrationSql).run();
  });

  afterAll(async () => {
    if (miniflare) {
      await miniflare.dispose();
    }
  });

  it("atomically prevents concurrent requests from exceeding 10,000 Neurons", async () => {
    const database = await miniflare.getD1Database("DB");
    const quota = new D1NeuronQuota(database);
    const day = "2026-12-19";

    const reservations = await Promise.all(
      Array.from({ length: 10 }, () => quota.reserveNeurons(day, 1_000)),
    );

    expect(reservations.filter((reservation) => reservation !== null)).toHaveLength(
      10,
    );
    expect(reservations.filter((reservation) => reservation === null)).toHaveLength(
      0,
    );
    await expect(quota.getUsage(day)).resolves.toBe(10_000);
  });
});
