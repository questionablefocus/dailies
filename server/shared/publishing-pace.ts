import { games } from "../../games/catalog";
import { addDays, type CalendarDate, type DateRange, datesTodaySomewhere, toCalendarDate } from "./calendar-date";

/** Puzzles are published this many days ahead of today (UTC), so every time zone always has its puzzle. */
export const DAYS_AHEAD = 14;

/** Yesterday in UTC is still today west of UTC, so its puzzle is published too. */
const DAYS_BEHIND = 1;

/** The dates a run publishes for, and which of them players can be on right now. */
export interface PublishingWindow extends DateRange {
  /** The dates that are today somewhere on Earth: their puzzles are needed first. */
  liveDates: readonly CalendarDate[];
}

/**
 * The publishing pace, the one place it's set out (PLAN.md's decisions log, 2026-12-31, has the measurements behind
 * it). Each hourly run publishes one puzzle, because most of a run's CPU is loading a game's pool or word list and its
 * generator's first calls, and Workers Free allows a Cron Trigger 10 ms. The most needed puzzle goes first: dates that
 * are today somewhere on Earth before the rest, then the earliest date, then the game listed first in the catalog.
 *
 * The games need one puzzle each a day, so 24 runs a day leave the rest for catching up: each game's new day 14 ahead
 * comes in the first runs after midnight UTC, and a new game's launch-day puzzle in the first run after it's deployed.
 *
 * A date that fails (fails validation, is refused by the catalog, or throws) is skipped for the run, and its game's
 * other dates go behind every other game's, so the other games' dates are tried before the failing game's next one. A
 * run tries at most one date per game, so even with every game but one failing, the healthy game gets a try every run.
 * Once the other games are full, though, a failing game's dates take the rest of the run's tries, each costing a
 * generation and validation. A date that keeps failing is retried every hour, and once it leaves the window its puzzle is never
 * published: a gap in the archive that breaks streaks.
 */
export const MAX_TRIES_PER_RUN = games.length;

/** How many hourly runs it takes to fill every game's empty publishing window, one puzzle a run. */
export const RUNS_TO_FILL_WINDOW = (DAYS_BEHIND + 1 + DAYS_AHEAD) * games.length;

/** The dates that should be published at `now`: yesterday through `DAYS_AHEAD` days ahead, in UTC. */
export function publishingWindow(now: Date): PublishingWindow {
  const today = toCalendarDate(now);
  return { from: addDays(today, -DAYS_BEHIND), to: addDays(today, DAYS_AHEAD), liveDates: datesTodaySomewhere(now) };
}
