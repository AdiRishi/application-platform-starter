import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";

import { bucketLifecycleRules } from "./cloudflare-config.ts";
import { type DeploymentConfig, resourceName } from "./deployment-config.ts";

// All starter data is disposable, including in prod. Destructive teardown is
// intentional for D1 and R2; production retention safeguards are not required.
export const dataPlane = Effect.fn("Infra.DataPlane")(function* (config: DeploymentConfig) {
  const database = yield* Cloudflare.D1.Database("ArtifactsDatabase", {
    name: resourceName("artifacts", config.stage),
    migrations: "../workers/api/migrations",
  });
  const artifacts = yield* Cloudflare.R2.Bucket("ArtifactsBucket", {
    name: resourceName("artifacts", config.stage),
    forceDestroy: true,
    lifecycleRules: [...bucketLifecycleRules],
  });
  const deadLetters = yield* Cloudflare.Queues.Queue("ProfileDeadLetters", {
    name: resourceName("dead-letters", config.stage),
  });
  const profileJobs = yield* Cloudflare.Queues.Queue("ProfileJobs", {
    name: resourceName("profile-jobs", config.stage),
  });
  return { artifacts, database, deadLetters, profileJobs };
});

export type DataPlane = Effect.Success<ReturnType<typeof dataPlane>>;
