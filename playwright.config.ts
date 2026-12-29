import { defineConfig, devices } from "@playwright/test";

import { howToPlaySeen } from "./e2e/support/how-to-play";

// Not Vite's default preview port, so it doesn't collide with sibling projects running locally. Set PLAYWRIGHT_PORT
// to run each worktree's tests against its own server, since a server already on the port is reused.
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4180);
const BASE_URL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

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
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
    // Seeds the puzzles e2e/global-setup.ts publishes: a test-only value, never the production secret.
    env: { PUZZLE_SEED_SECRET: process.env.PUZZLE_SEED_SECRET ?? "end-to-end-tests-only" },
  },
});
