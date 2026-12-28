import { execFileSync } from "node:child_process";

import type { FullConfig } from "@playwright/test";

import { games } from "../games/catalog";

/**
 * Gets the local D1 database ready before any test runs: migrations, then every game's puzzles from its first
 * day, published by the Worker's own scheduled handler on the server under test. Playwright starts that server
 * before this runs, so a dev server reused on the test port gets the puzzles too.
 */
export default function prepareLocalDatabase(config: FullConfig) {
  const serverUrl = config.webServer?.url;
  if (!serverUrl) throw new Error("playwright.config.ts must configure webServer.url");
  const firstPuzzleDay = games
    .map((game) => game.firstPuzzleDate)
    .reduce((earliest, date) => (date < earliest ? date : earliest));
  const today = new Date().toISOString().slice(0, 10);

  execFileSync("pnpm", ["db:migrate:local"], { stdio: "inherit" });
  execFileSync(
    "pnpm",
    [
      "puzzles:publish:local",
      "--url",
      new URL(serverUrl).origin,
      "--from",
      firstPuzzleDay < today ? firstPuzzleDay : today,
    ],
    { stdio: "inherit" },
  );
}
