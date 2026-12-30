import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

import { fakeDailiesApp, WORKER_TESTS_ORIGIN } from "./test/fake-dailies-app";

/** Tests of Dailies where signing in isn't set up, as in production until it goes live. */
const WITHOUT_SIGN_IN_TESTS = "test/without-sign-in/**/*.test.ts";

/**
 * Worker tests run against the built Worker (`pnpm build` first), so they exercise the same server bundle and
 * generated config that gets deployed. With `signIn`, Dailies signs in through the auth client's fake auth service.
 */
function workerTests({ name, include, exclude = [], signIn }: WorkerTests) {
  return {
    plugins: [
      cloudflareTest(async ({ inject }) => ({
        wrangler: { configPath: "./build/server/wrangler.json" },
        remoteBindings: false,
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: await readD1Migrations("./migrations"),
            PUZZLE_SEED_SECRET: "test-seed-secret",
            ...(signIn
              ? {
                  AUTH_ISSUER: inject("fakeIssuerUrl"),
                  DAILIES_CLIENT_SECRET: fakeDailiesApp(WORKER_TESTS_ORIGIN).clientSecret,
                }
              : {}),
          },
        },
      })),
    ],
    test: {
      name,
      include,
      exclude,
      setupFiles: ["./test/database-setup.ts"],
      globalSetup: signIn ? ["./test/fake-issuer-setup.ts"] : [],
    },
  };
}

interface WorkerTests {
  name: string;
  include: string[];
  exclude?: string[];
  signIn: boolean;
}

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "domain",
          include: ["games/**/*.test.ts", "generator/**/*.test.ts", "server/**/*.test.ts"],
          environment: "node",
        },
      },
      workerTests({ name: "worker", include: ["test/**/*.test.ts"], exclude: [WITHOUT_SIGN_IN_TESTS], signIn: true }),
      workerTests({ name: "worker without sign-in", include: [WITHOUT_SIGN_IN_TESTS], signIn: false }),
    ],
    passWithNoTests: true,
  },
});
