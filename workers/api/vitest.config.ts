import { resolve } from "node:path";

import type { ApiEnv } from "@repo/infra/worker-bindings";
import { d1, e2eProjects, entrypoint, r2, text } from "@repo/testing/worker-config";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: e2eProjects<ApiEnv>({
      main: "./tests/e2e/worker.ts",
      migrations: resolve(import.meta.dirname, "migrations"),
      setupFiles: ["./tests/e2e/setup.ts"],
      bindings: {
        ARTIFACTS: r2,
        DB: d1,
        ENVIRONMENT: text("test"),
        PROFILE_JOBS: entrypoint("RecordedQueue"),
      },
    }),
  },
});
