import type { ProcessorEnv } from "@repo/infra/worker-bindings";
import { durableObject, e2eProjects, entrypoint, text } from "@repo/testing/worker-config";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["tests/**/*.test.ts"],
          exclude: ["tests/e2e/**"],
        },
      },
      ...e2eProjects<ProcessorEnv>({
        main: "./tests/e2e/worker.ts",
        setupFiles: ["./tests/e2e/setup.ts"],
        bindings: {
          API: entrypoint("ApiStandIn"),
          DEAD_LETTER_QUEUE_NAME: text("profile-dead-letters"),
          ENVIRONMENT: text("test"),
          PROFILE_SESSIONS: durableObject("CsvProfileSession"),
        },
      }),
    ],
  },
});
