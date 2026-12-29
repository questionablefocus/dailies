import { addDays, type CalendarDate, type DateRange } from "./calendar-date";

/** Puzzles are published this many days ahead of today (UTC), so every time zone always has its puzzle. */
export const DAYS_AHEAD = 14;

/** Yesterday in UTC is still today west of UTC, so its puzzle is published too. */
const DAYS_BEHIND = 1;

/**
 * Each hourly run publishes at most this many puzzles per game, earliest first, so a run stays well inside the
 * Workers Free plan's 10 ms of CPU per Cron Trigger. Once the window is full, each game needs one more a day.
 */
export const MAX_PUZZLES_PER_GAME_PER_RUN = 2;

/** How many runs it takes to fill an empty publishing window. */
export const RUNS_TO_FILL_WINDOW = Math.ceil((DAYS_BEHIND + 1 + DAYS_AHEAD) / MAX_PUZZLES_PER_GAME_PER_RUN);

/** The dates that should be published on `today` (UTC): yesterday through `DAYS_AHEAD` days ahead. */
export function publishingWindow(today: CalendarDate): DateRange {
  return { from: addDays(today, -DAYS_BEHIND), to: addDays(today, DAYS_AHEAD) };
}
