import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { deploymentConfig } from "./src/deployment-config.ts";
import { project } from "./src/project.ts";
import { webApplication } from "./src/web-application.ts";
import { workerGraph } from "./src/workers.ts";

export const Infrastructure = Effect.gen(function* () {
  const config = yield* deploymentConfig();
  const workers = yield* workerGraph(config);
  const web = yield* webApplication(config, workers);

  return { websiteUrl: web.url.as<string>() };
});

export default Alchemy.Stack(
  project.stackName,
  {
    providers: Cloudflare.providers(),
    // Local stages run every resource in workerd, so their state stays in this
    // checkout's `.alchemy/` with the local data and needs no Cloudflare login.
    state: Layer.unwrap(
      Alchemy.Stage.pipe(
        Effect.map((stage) =>
          stage === "staging" || stage === "prod" ? Cloudflare.state() : Alchemy.localState(),
        ),
      ),
    ),
  },
  Infrastructure,
);
