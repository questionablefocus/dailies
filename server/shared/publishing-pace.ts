import { games } from "../../games/catalog";
import { addDays, type CalendarDate, type DateRange } from "./calendar-date";

/** Puzzles are published this many days ahead of today (UTC), so every time zone always has its puzzle. */
export const DAYS_AHEAD = 14;

/** Yesterday in UTC is still today west of UTC, so its puzzle is published too. */
const DAYS_BEHIND = 1;

/**
 * Each hourly run publishes one puzzle: the earliest missing date of any game, ties going to the game listed first.
 * The Workers Free plan allows 10 ms of CPU per Cron Trigger run, and most of a publishing run's cost is per game
 * (loading its pool or word list and its generator's first calls), so a run pays for one game only. Production runs
 * that published one puzzle for each of six games used 15–32 ms (once 96 ms); one game's puzzle fits under 10 ms.
 *
 * 24 runs a day against 6 puzzles needed a day (one per game) leaves 18 spare runs to catch up with: a new game's
 * launch-day puzzle comes in the first run after deploy and its 14 days ahead over the next 14 runs, and after a gap
 * the earliest dates of every game come first, so yesterday's and today's puzzles are back within 12 runs.
 *
 * A date that fails gets skipped for that run and the next is tried, up to this many dates a run, so one bad date
 * never holds up later dates or other games, and a run that keeps failing still costs at most a few games' loads.
 */
export const MAX_TRIES_PER_RUN = 3;

/** How many hourly runs it takes to fill every game's empty publishing window, one puzzle a run. */
export const RUNS_TO_FILL_WINDOW = (DAYS_BEHIND + 1 + DAYS_AHEAD) * games.length;

/** The dates that should be published on `today` (UTC): yesterday through `DAYS_AHEAD` days ahead. */
export function publishingWindow(today: CalendarDate): DateRange {
  return { from: addDays(today, -DAYS_BEHIND), to: addDays(today, DAYS_AHEAD) };
}
