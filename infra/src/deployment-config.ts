import * as Alchemy from "alchemy";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Function from "effect/Function";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";

import { project } from "./project.ts";

// Workers typecheck this module through `@repo/infra/worker-bindings`, so it
// must not import Node modules. Finding a checkout's stage lives in
// `dev-stages.ts`.

interface StagePolicy {
  readonly environment: "local" | "staging" | "production" | "test";
  readonly web: { readonly workersDev: boolean; readonly domain: string | null };
}

const stages = {
  dev: { environment: "local", web: { workersDev: true, domain: null } },
  staging: { environment: "staging", web: { workersDev: true, domain: null } },
  prod: { environment: "production", web: { workersDev: true, domain: null } },
} as const;

/** A linked worktree's own dev stage, named after its folder by `dev-stages.ts`. */
const WorktreeStage = Schema.TemplateLiteral([
  "dev-",
  Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)),
]);
const TestStage = Schema.TemplateLiteral([
  "test-",
  Schema.String.check(Schema.isPattern(/^[a-f0-9]{8}$/u)),
]);
export const Stage = Schema.Union([Schema.Literals(Record.keys(stages)), WorktreeStage, TestStage]);
export type Stage = typeof Stage.Type;
export type WorktreeStage = typeof WorktreeStage.Type;

export const decodeStage = Function.flow(
  Schema.decodeUnknownEffect(Stage),
  Effect.mapError((error) => new Config.ConfigError(error)),
);

export const stagePolicy = (stage: Stage): StagePolicy =>
  Object.entries(stages).find(([name]) => name === stage)?.[1] ??
  (Schema.is(WorktreeStage)(stage)
    ? stages.dev
    : { environment: "test", web: { workersDev: true, domain: null } });

export const deploymentConfig = Effect.fn("Infra.DeploymentConfig")(function* () {
  const stack = yield* Alchemy.Stack;
  const stage = yield* decodeStage(stack.stage);
  return { ...stagePolicy(stage), stage };
});

export type DeploymentConfig = Effect.Success<ReturnType<typeof deploymentConfig>>;

/**
 * A resource's physical name, such as `application-platform-starter-api-prod`.
 * Worktrees run side by side, and local Workers find each other by name
 * through one registry for the whole machine, so every name carries its stage.
 */
export const resourceName = (resource: string, stage: Stage) =>
  `${project.resourcePrefix}-${resource}-${stage}`;
