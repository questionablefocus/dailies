import { execFileSync } from "node:child_process";

import type { FullConfig } from "@playwright/test";

import { earliestFirstPuzzleDate } from "../games/catalog";
import { addDays, calendarDateIn, toCalendarDate } from "../server/shared/calendar-date";
import { E2E_STATE_DIR } from "./support/e2e-state";
import { numberCrossLayoutFixturesSql } from "./support/number-cross-fixture";
import { targetFixtureSql } from "./support/target-fixture";

const nonInteractiveEnv = { ...process.env, CI: "1" };

/**
 * Gets the isolated E2E D1 database (`.wrangler/e2e/state`) ready before any test runs: migrations, then every game's
 * puzzles from its first day published by the Worker's own scheduled handler on the server under test, then the fixed
 * Target fixture on yesterday/today/tomorrow UTC (and local today) so a 00:00 UTC rollover never invalidates it, and
 * finally a Small and a Large Number Cross on recent days for the layout tests.
 */
export default function prepareLocalDatabase(config: FullConfig) {
  const serverUrl = config.projects[0]?.use.baseURL;
  if (!serverUrl) throw new Error("playwright.config.ts must configure use.baseURL");
  const firstPuzzleDay = earliestFirstPuzzleDate();
  const today = toCalendarDate(new Date());

  execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "migrations",
      "apply",
      "DB",
      "--local",
      "--persist-to",
      E2E_STATE_DIR,
      "--config",
      "wrangler.jsonc",
    ],
    { stdio: "inherit", env: nonInteractiveEnv },
  );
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
  const localDate = calendarDateIn(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date()) ?? today;
  const fixtureDates = new Set([addDays(today, -1), today, addDays(today, 1), localDate]);
  for (const date of fixtureDates) {
    execFileSync(
      "pnpm",
      [
        "exec",
        "wrangler",
        "d1",
        "execute",
        "dailies",
        "--local",
        "--persist-to",
        E2E_STATE_DIR,
        "--command",
        targetFixtureSql(date),
      ],
      { stdio: "inherit", env: nonInteractiveEnv },
    );
  }
  execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "execute",
      "dailies",
      "--local",
      "--persist-to",
      E2E_STATE_DIR,
      "--command",
      numberCrossLayoutFixturesSql(today),
    ],
    { stdio: "inherit", env: nonInteractiveEnv },
  );
}
