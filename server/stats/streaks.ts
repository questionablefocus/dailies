import type { StreakPlay } from "../plays/plays";
import { addDays, type CalendarDate, daysBetween } from "../shared/calendar-date";

export interface Streaks {
  current: number;
  best: number;
}

export interface StreakOptions {
  /**
   * Whether today's puzzle can still extend the streak. While it can, a streak that ran up to yesterday is still
   * current. Defaults to true.
   */
  todayStillOpen?: boolean;
}

/**
 * Current and best runs of consecutive days among `days` (the puzzle dates that extended the streak), for the stats
 * page, which shows both. The best walks every day; the current is `currentStreakOver`'s.
 */
export function streaksOver(
  days: readonly CalendarDate[],
  today: CalendarDate,
  { todayStillOpen = true }: StreakOptions = {},
): Streaks {
  const sortedDays = sortedDistinct(days);
  return { current: currentRunInSorted(sortedDays, today, todayStillOpen), best: longestRun(sortedDays) };
}

/**
 * The current run of consecutive days among `days` up to `today`, as `streaksOver` counts it, without the best (the
 * home page's streaks). Past sorting the days, it reads only a few dates, however long the streak: the run is found by
 * halving (`runLengthEndingAt`).
 */
export function currentStreakOver(
  days: readonly CalendarDate[],
  today: CalendarDate,
  { todayStillOpen = true }: StreakOptions = {},
): number {
  return currentRunInSorted(sortedDistinct(days), today, todayStillOpen);
}

/**
 * The length of the run of consecutive days ending at `sortedDays[endIndex]` (sorted, without repeats). Day `i` is in
 * that run exactly when it is as many days before the end as there are days after it up to the end, which holds for
 * every day in the run and none before it, so the run's start is found by halving: a few dates read, however long the
 * run.
 */
export function runLengthEndingAt(sortedDays: readonly CalendarDate[], endIndex: number): number {
  const inTheRun = (index: number) => daysBetween(sortedDays[index]!, sortedDays[endIndex]!) === endIndex - index;
  let [outside, inside] = [-1, endIndex];
  while (inside - outside > 1) {
    const middle = Math.floor((outside + inside) / 2);
    if (inTheRun(middle)) inside = middle;
    else outside = middle;
  }
  return endIndex - inside + 1;
}

export function sortedDistinct(days: readonly CalendarDate[]): CalendarDate[] {
  return [...new Set(days)].toSorted();
}

/** The puzzle dates of the plays that counted on their day: the days a streak is made of. */
export function onTheDayDates(plays: readonly StreakPlay[]): CalendarDate[] {
  return plays.filter((play) => play.onTheDay).map((play) => play.puzzleDate);
}

/**
 * The run ending at today, or at yesterday while today can still extend it, among days already sorted without repeats;
 * days after `today` don't count.
 */
function currentRunInSorted(sortedDays: readonly CalendarDate[], today: CalendarDate, todayStillOpen: boolean): number {
  let latest = sortedDays.length - 1;
  while (latest >= 0 && sortedDays[latest]! > today) latest -= 1;
  const latestDay = sortedDays[latest];
  const stillCurrent = latestDay === today || (todayStillOpen && latestDay === addDays(today, -1));
  return stillCurrent ? runLengthEndingAt(sortedDays, latest) : 0;
}

function longestRun(sortedDays: readonly CalendarDate[]): number {
  let best = 0;
  let run = 0;
  let previous: CalendarDate | undefined;
  for (const day of sortedDays) {
    run = previous !== undefined && daysBetween(previous, day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}
