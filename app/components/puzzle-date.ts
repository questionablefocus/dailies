import { daysBetween } from "../../server/shared/calendar-date";

const puzzleDateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** A puzzle's calendar date (`YYYY-MM-DD`) as "Wed 10 Mar". */
export function formatPuzzleDate(date: string): string {
  return puzzleDateFormat.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

const shortPuzzleDateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A puzzle's calendar date (`YYYY-MM-DD`) as "30 Dec". */
export function formatShortPuzzleDate(date: string): string {
  return shortPuzzleDateFormat.format(new Date(`${date}T00:00:00Z`));
}

const longDayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** A calendar date (`YYYY-MM-DD`) as "Wednesday 30 December". */
export function formatLongDay(date: string): string {
  return longDayFormat.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

/** Days back that a weekday alone names unambiguously: within the last week. */
const DAYS_A_WEEKDAY_NAMES = 6;

/**
 * A puzzle's date as a short label relative to `today`: "Today", "Yesterday", a weekday ("Mon") within the last week,
 * and "Wed 10 Mar" otherwise.
 */
export function formatRelativeDay(date: string, today: string): string {
  const daysAgo = daysBetween(date, today);
  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  if (daysAgo > 1 && daysAgo <= DAYS_A_WEEKDAY_NAMES) return weekdayFormat.format(new Date(`${date}T00:00:00Z`));
  return formatPuzzleDate(date);
}
