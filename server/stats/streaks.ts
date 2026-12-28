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

/** Current and best runs of consecutive days among `days` (the puzzle dates that extended the streak). */
export function streaksOver(
  days: readonly CalendarDate[],
  today: CalendarDate,
  { todayStillOpen = true }: StreakOptions = {},
): Streaks {
  const distinctDays = [...new Set(days)].toSorted();
  return {
    current: currentStreak(new Set(distinctDays), today, todayStillOpen),
    best: longestRun(distinctDays),
  };
}

function currentStreak(days: ReadonlySet<CalendarDate>, today: CalendarDate, todayStillOpen: boolean): number {
  const waitingForToday = todayStillOpen && !days.has(today);
  let day = waitingForToday ? addDays(today, -1) : today;
  let length = 0;
  while (days.has(day)) {
    length += 1;
    day = addDays(day, -1);
  }
  return length;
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
