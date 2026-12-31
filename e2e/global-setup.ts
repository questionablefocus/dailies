import { execFileSync } from "node:child_process";

import type { FullConfig } from "@playwright/test";

import { earliestFirstPuzzleDate } from "../games/catalog";
import { calendarDateIn, toCalendarDate } from "../server/shared/calendar-date";
import { numberCrossLayoutFixturesSql } from "./support/number-cross-fixture";
import { targetFixtureSql } from "./support/target-fixture";

/**
 * Gets the local D1 database ready before any test runs: migrations, then every game's puzzles from its first
 * day, published by the Worker's own scheduled handler on the server under test, then a fixed Target puzzle for
 * today (in UTC and in this machine's time zone) that some tests need. Playwright starts that server before this runs,
 * so a dev server reused on the test port gets the puzzles too. Last, a Small and a Large Number Cross on recent days,
 * for the layout tests.
 */
export default function prepareLocalDatabase(config: FullConfig) {
  const serverUrl = config.projects[0]?.use.baseURL;
  if (!serverUrl) throw new Error("playwright.config.ts must configure use.baseURL");
  const firstPuzzleDay = earliestFirstPuzzleDate();
  const today = toCalendarDate(new Date());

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
  const localDate = calendarDateIn(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date()) ?? today;
  for (const date of new Set([today, localDate])) {
    execFileSync(
      "pnpm",
      ["exec", "wrangler", "d1", "execute", "dailies", "--local", "--command", targetFixtureSql(date)],
      {
        stdio: "inherit",
      },
    );
  }
  execFileSync(
    "pnpm",
    ["exec", "wrangler", "d1", "execute", "dailies", "--local", "--command", numberCrossLayoutFixturesSql(today)],
    { stdio: "inherit" },
  );
}
