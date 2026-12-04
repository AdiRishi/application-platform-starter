import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { decodeStage, resourceName, stagePolicy } from "../src/deployment-config.ts";
import { project } from "../src/project.ts";

it.effect("accepts the supported deployment stages", () =>
  Effect.gen(function* () {
    for (const stage of ["dev", "dev-bold-oak-a3f2", "staging", "prod", "test-deadbeef"]) {
      expect(yield* decodeStage(stage)).toBe(stage);
    }
  }),
);

it.effect("rejects unsupported deployment stages", () =>
  Effect.gen(function* () {
    for (const stage of [
      "production",
      "test",
      "test-local",
      "test-123",
      "dev-",
      "dev-Bold-Oak",
      "dev-bold--oak",
    ]) {
      const invalid = yield* Effect.flip(decodeStage(stage));
      expect(invalid._tag).toBe("ConfigError");
    }
  }),
);

it("runs a worktree's stage with the local dev policy", () => {
  expect(stagePolicy("dev-bold-oak-a3f2")).toEqual(stagePolicy("dev"));
  expect(stagePolicy("dev").environment).toBe("local");
  expect(stagePolicy("staging").environment).toBe("staging");
  expect(stagePolicy("prod").environment).toBe("production");
  expect(stagePolicy("test-deadbeef").environment).toBe("test");
});

it("names each resource after the project, the resource, and the stage", () => {
  expect(resourceName("api", "prod")).toBe(`${project.resourcePrefix}-api-prod`);
  expect(resourceName("artifacts", "dev-bold-oak-a3f2")).toBe(
    `${project.resourcePrefix}-artifacts-dev-bold-oak-a3f2`,
  );
});
