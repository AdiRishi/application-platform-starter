import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export const tanstackStartConfig = defineConfig({
  build: {
    rolldownOptions: {
      // Alchemy supplies this module in the Worker runtime. Standalone CI
      // builds must leave it unresolved.
      external: ["cloudflare:workers"],
    },
  },
  environments: {
    // Bundles the server for workerd with the settings Alchemy's Vite plugin
    // gives a deployed build. The app's E2E tests then load the bundle that
    // ships, rather than thousands of dependency modules a test isolate would
    // otherwise fetch one at a time.
    ssr: {
      // Vite settles NODE_ENV before it loads this config: "production" for a
      // build unless NODE_ENV says otherwise, whatever the mode.
      define: { "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV) },
      resolve: {
        noExternal: true,
        conditions: ["workerd", "worker", "module", "browser", "development|production"],
      },
    },
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackStart({ server: { entry: "./worker.ts" } }),
    viteReact(),
  ],
});
