import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";

import { workerCompatibility, workerObservability } from "./cloudflare-config.ts";
import { type DeploymentConfig, resourceName } from "./deployment-config.ts";
import { websiteBindings } from "./worker-bindings.ts";
import type { Workers } from "./workers.ts";

export const webApplication = Effect.fn("Infra.WebApplication")(function* (
  config: DeploymentConfig,
  workers: Workers,
) {
  const web = yield* Cloudflare.Website.Vite("WebApplication", {
    name: resourceName("web", config.stage),
    rootDir: "../apps/web",
    main: "src/worker.ts",
    compatibility: workerCompatibility,
    workersDev: config.web.workersDev,
    domain: config.web.domain,
    observability: workerObservability,
    memo: {
      include: [
        "**/*",
        "../../packages/*/src/**",
        "../../packages/*/package.json",
        "../../tooling/tsconfig/**",
        "../../tooling/vite/src/**",
        "../../tooling/vite/package.json",
      ],
      lockfile: true,
    },
    env: websiteBindings(config.environment, workers.api, workers.processor),
  });

  return web;
});
