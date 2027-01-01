import { resolve } from "node:path";

import { defineConfig, devices } from "@playwright/test";

import { E2E_STATE_DIR } from "./e2e/support/e2e-state";
import { howToPlaySeen } from "./e2e/support/how-to-play";
import { fakeDailiesApp } from "./test/fake-dailies-app";

// Not Vite's default preview port, so it doesn't collide with sibling projects running locally. Set PLAYWRIGHT_PORT
// to run each worktree's tests against its own server, since a server already on the port is reused.
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4180);
const BASE_URL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);
// The server's request.cf, with its time zone pinned to UTC (see e2e/support/utc-request-cf.mjs).
const REQUEST_CF_PATH = resolve(".wrangler/e2e/cf.json");
// The fake auth service the tests sign in with, on the next port.
const AUTH_SERVICE_URL = `http://localhost:${PORT + 1}`;
// Seeds the puzzles e2e/global-setup.ts publishes: a test-only value, never the production secret.
const PUZZLE_SEED_SECRET = process.env.PUZZLE_SEED_SECRET ?? "end-to-end-tests-only";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    storageState: howToPlaySeen(BASE_URL),
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      // Run mobile only on specs with responsive layout or touch gameplay; protocol/sync/auth specs run on desktop.
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testMatch: [
        "**/header.spec.ts",
        "**/home.spec.ts",
        "**/share-button.spec.ts",
        "**/anagram.spec.ts",
        "**/word-guess.spec.ts",
        "**/target.spec.ts",
        "**/sum-strike.spec.ts",
        "**/sudoku.spec.ts",
        "**/number-cross.spec.ts",
        "**/friends-results.spec.ts",
      ],
    },
  ],
  webServer: [
    {
      command: `node e2e/support/utc-request-cf.mjs "${REQUEST_CF_PATH}" && pnpm build && pnpm exec wrangler dev --config build/server/wrangler.json --persist-to "${E2E_STATE_DIR}" --port ${PORT} --infer-origin-from-routes=false --show-interactive-dev-session=false --var "PUZZLE_SEED_SECRET:${PUZZLE_SEED_SECRET}"`,
      url: `${BASE_URL}/api/health`,
      reuseExistingServer: !isCI,
      timeout: 120_000,
      env: {
        PUZZLE_SEED_SECRET,
        CLOUDFLARE_CF_FETCH_PATH: REQUEST_CF_PATH,
        // Signing in through the fake auth service below (vite.config.ts puts these in the build's vars).
        E2E_AUTH_ISSUER: AUTH_SERVICE_URL,
        E2E_DAILIES_CLIENT_SECRET: fakeDailiesApp(BASE_URL).clientSecret,
      },
    },
    {
      command: `node --import ./generator/node/resolve-extensionless-imports.ts e2e/support/start-fake-auth-service.ts ${BASE_URL} ${AUTH_SERVICE_URL}`,
      url: `${AUTH_SERVICE_URL}/.well-known/jwks.json`,
      reuseExistingServer: !isCI,
    },
  ],
});
