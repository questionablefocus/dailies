import { daysBetween } from "../../server/shared/calendar-date";
import { type CalendarMonth, firstDayOf } from "../../server/shared/calendar-month";

/** A calendar date (`YYYY-MM-DD`) as the instant its day starts in UTC, which the formats below read it in. */
function startOfDay(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function dateFormat(options: Intl.DateTimeFormatOptions): (date: string) => string {
  const format = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (date) => format.format(startOfDay(date)).replace(",", "");
}

/** A puzzle's calendar date (`YYYY-MM-DD`) as "Wed 10 Mar". */
export const formatPuzzleDate = dateFormat({ weekday: "short", day: "numeric", month: "short" });

/** A puzzle's calendar date (`YYYY-MM-DD`) as "30 Dec". */
export const formatShortPuzzleDate = dateFormat({ day: "numeric", month: "short" });

/** A calendar date (`YYYY-MM-DD`) as "28 Dec 2026". */
export const formatDateWithYear = dateFormat({ day: "numeric", month: "short", year: "numeric" });

/** A calendar date (`YYYY-MM-DD`) as "Wednesday 30 December". */
export const formatLongDay = dateFormat({ weekday: "long", day: "numeric", month: "long" });

const formatWeekday = dateFormat({ weekday: "short" });

/** Days back that a weekday alone names unambiguously: within the last week. */
const DAYS_A_WEEKDAY_NAMES = 6;

/**
 * A puzzle's date relative to `today`, as a short label to show ("Today", "Yesterday", "Mon" within the last week, and
 * "Wed 10 Mar" otherwise) and a spoken one with the full date ("Today, Wed 30 Dec", "Mon 28 Dec").
 */
export function relativeDay(date: string, today: string): { shown: string; spoken: string } {
  const fullDate = formatPuzzleDate(date);
  const daysAgo = daysBetween(date, today);
  if (daysAgo === 0) return { shown: "Today", spoken: `Today, ${fullDate}` };
  if (daysAgo === 1) return { shown: "Yesterday", spoken: `Yesterday, ${fullDate}` };
  if (daysAgo > 1 && daysAgo <= DAYS_A_WEEKDAY_NAMES) return { shown: formatWeekday(date), spoken: fullDate };
  return { shown: fullDate, spoken: fullDate };
}

const monthFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = dateFormat(options);
  return (month: CalendarMonth) => format(firstDayOf(month));
};

/** A calendar month (`YYYY-MM`) as "December 2026". */
export const formatMonth = monthFormat({ month: "long", year: "numeric" });

/** A calendar month (`YYYY-MM`) as "Dec". */
export const formatShortMonth = monthFormat({ month: "short" });
