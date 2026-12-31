import { addDays, type CalendarDate } from "./calendar-date";

/** A month on the calendar as `YYYY-MM`. */
export type CalendarMonth = string;

const CALENDAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isCalendarMonth(value: unknown): value is CalendarMonth {
  return typeof value === "string" && CALENDAR_MONTH_PATTERN.test(value);
}

export function monthOf(date: CalendarDate): CalendarMonth {
  return date.slice(0, 7);
}

/** The month's year, as `YYYY`. */
export function yearOf(month: CalendarMonth): string {
  return month.slice(0, 4);
}

export function firstDayOf(month: CalendarMonth): CalendarDate {
  return `${month}-01`;
}

export function lastDayOf(month: CalendarMonth): CalendarDate {
  return addDays(firstDayOf(nextMonth(month)), -1);
}

/** The months from `from` to `to`, inclusive, oldest first; none when `from` is later. */
export function monthsBetween(from: CalendarMonth, to: CalendarMonth): CalendarMonth[] {
  const months: CalendarMonth[] = [];
  for (let month = from; month <= to; month = nextMonth(month)) months.push(month);
  return months;
}

/** `months` grouped by year, newest year first, each year's months in the order given. */
export function monthsByYear(months: readonly CalendarMonth[]): { year: string; months: CalendarMonth[] }[] {
  const years = [...new Set(months.map(yearOf))].toReversed();
  return years.map((year) => ({ year, months: months.filter((month) => yearOf(month) === year) }));
}

function nextMonth(month: CalendarMonth): CalendarMonth {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, monthNumber!, 1)).toISOString().slice(0, 7);
}
