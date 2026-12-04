import type { WebsiteEnv } from "@repo/infra/worker-bindings";
import { e2eProjects, entrypoint, text } from "@repo/testing/worker-config";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/**/*.test.ts"],
          exclude: ["tests/e2e/**"],
        },
      },
      {
        plugins: [tailwindcss(), viteReact()],
        test: {
          name: "browser",
          include: ["tests/**/*.test.tsx"],
          setupFiles: ["./tests/setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
      ...e2eProjects<WebsiteEnv>({
        main: "./tests/e2e/worker.ts",
        setupFiles: ["./tests/e2e/setup.ts"],
        bindings: {
          API: entrypoint("ApiStandIn"),
          ARTIFACTS: entrypoint("ArtifactsStandIn"),
          ENVIRONMENT: text("test"),
          PROCESSING: entrypoint("ProcessingStandIn"),
        },
      }),
    ],
  },
});
