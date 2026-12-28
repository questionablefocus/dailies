import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "domain",
          include: ["games/**/*.test.ts", "generator/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        // Worker tests run against the built Worker (`pnpm build` first), so they exercise
        // the same server bundle and generated config that gets deployed.
        plugins: [
          cloudflareTest({
            wrangler: { configPath: "./build/server/wrangler.json" },
            remoteBindings: false,
          }),
        ],
        test: {
          name: "worker",
          include: ["test/**/*.test.ts"],
        },
      },
    ],
    passWithNoTests: true,
  },
});
