import { bindings, defineConfig, defineWorker } from "cf/config";

const DEPLOY_VERSION = new Date().toISOString();

export default defineConfig({
  worker: defineWorker({
    name: "haenko",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-19",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      AI: bindings.ai({ dev: { remote: true } }),
      DB: bindings.d1({
        name: "haenko",
        id: "2de72f09-e4ef-4c80-bd6d-110dcbff2dba",
        dev: { remote: true },
      }),
      BETTER_AUTH_SECRET: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      OWNER_EMAIL: bindings.text("sebastian.lehto@gmail.com"),
      BETTER_AUTH_URL: bindings.text(
        "https://haenko.sebastian-lehto.workers.dev",
      ),
      VERSION: bindings.text(DEPLOY_VERSION),
    },
  }),
});
