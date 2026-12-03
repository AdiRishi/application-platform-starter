import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { workerCompatibility } from "@repo/infra/cloudflare-config";
import { defineConfig } from "vitest/config";

// Every module here imports `cloudflare:workers`, so the tests run in workerd.
export default defineConfig({
  plugins: [cloudflareTest({ miniflare: { compatibilityDate: workerCompatibility.date } })],
  test: {
    name: "workerd",
    include: ["tests/**/*.test.ts"],
  },
});
