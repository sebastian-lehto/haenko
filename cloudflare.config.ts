import { bindings, defineConfig, defineWorker } from "cf/config";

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
    },
  }),
});
