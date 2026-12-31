import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

/** Tests of Dailies where signing in isn't set up, as on previews. */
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
            ...signInBindings(signIn ? inject("fakeIssuer") : undefined),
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

/**
 * Sign-in through the fake auth service, or (without it) as on previews: no issuer, though they may have a client
 * secret. Set either way, so the tests don't depend on a build that `pnpm e2e` left pointing at its own fake.
 */
function signInBindings(fakeIssuer: { url: string; clientSecret: string } | undefined) {
  if (!fakeIssuer) return { AUTH_ISSUER: "", DAILIES_CLIENT_SECRET: "a-client-secret-without-an-issuer-0123456789" };
  return { AUTH_ISSUER: fakeIssuer.url, DAILIES_CLIENT_SECRET: fakeIssuer.clientSecret };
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
          include: ["app/**/*.test.ts", "games/**/*.test.ts", "generator/**/*.test.ts", "server/**/*.test.ts"],
          environment: "node",
        },
      },
      workerTests({ name: "worker", include: ["test/**/*.test.ts"], exclude: [WITHOUT_SIGN_IN_TESTS], signIn: true }),
      workerTests({ name: "worker without sign-in", include: [WITHOUT_SIGN_IN_TESTS], signIn: false }),
    ],
    passWithNoTests: true,
  },
});
