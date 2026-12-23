import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "92da46e7b5cff0867de161490c6a20d4",
  worker: defineWorker({
    name: "liz-fotoestudio-app",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-22",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["app.lizdyfotoestudio.com"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
