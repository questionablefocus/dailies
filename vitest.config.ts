import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "domain",
          include: ["games/**/*.test.ts", "generator/**/*.test.ts", "server/**/*.test.ts", "app/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        // Worker tests run against the built Worker (`pnpm build` first), so they exercise
        // the same server bundle and generated config that gets deployed.
        plugins: [
          cloudflareTest(async () => ({
            wrangler: { configPath: "./build/server/wrangler.json" },
            remoteBindings: false,
            miniflare: {
              bindings: {
                TEST_MIGRATIONS: await readD1Migrations("./migrations"),
                PUZZLE_SEED_SECRET: "test-seed-secret",
              },
            },
          })),
        ],
        test: {
          name: "worker",
          include: ["test/**/*.test.ts"],
          setupFiles: ["./test/database-setup.ts"],
        },
      },
    ],
    passWithNoTests: true,
  },
});
