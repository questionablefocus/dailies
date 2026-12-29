import { addDays, type CalendarDate, type DateRange, daysBetween } from "./calendar-date";

/** Puzzles are published this many days ahead of today (UTC), so every time zone always has its puzzle. */
export const DAYS_AHEAD = 14;

/**
 * Each hourly run publishes at most this many puzzles per game, earliest first, so a run stays well inside the
 * Workers Free plan's 10 ms of CPU per Cron Trigger. Once the window is full, each game needs one more a day.
 */
export const MAX_PUZZLES_PER_GAME_PER_RUN = 2;

/**
 * The dates that should be published on `today` (UTC): yesterday, which is still today west of UTC, through
 * `DAYS_AHEAD` days ahead.
 */
export function publishingWindow(today: CalendarDate): DateRange {
  return { from: addDays(today, -1), to: addDays(today, DAYS_AHEAD) };
}

/** How many runs it takes to fill an empty publishing window. */
export function runsToFillWindow(window: DateRange): number {
  return Math.ceil((daysBetween(window.from, window.to) + 1) / MAX_PUZZLES_PER_GAME_PER_RUN);
}
