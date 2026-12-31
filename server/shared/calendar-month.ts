import type { CalendarDate } from "./calendar-date";

/** A month on the calendar as `YYYY-MM`. */
export type CalendarMonth = string;

const CALENDAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isCalendarMonth(value: unknown): value is CalendarMonth {
  return typeof value === "string" && CALENDAR_MONTH_PATTERN.test(value);
}

export function monthOf(date: CalendarDate): CalendarMonth {
  return date.slice(0, 7);
}

export function firstDayOf(month: CalendarMonth): CalendarDate {
  return `${month}-01`;
}

export function lastDayOf(month: CalendarMonth): CalendarDate {
  const [year, monthNumber] = month.split("-").map(Number);
  // Day 0 of the next month is this month's last day.
  return new Date(Date.UTC(year!, monthNumber!, 0)).toISOString().slice(0, 10);
}

/** The months from `from` to `to`, inclusive, oldest first; none when `from` is later. */
export function monthsBetween(from: CalendarMonth, to: CalendarMonth): CalendarMonth[] {
  const months: CalendarMonth[] = [];
  for (let month = from; month <= to; month = nextMonth(month)) months.push(month);
  return months;
}

function nextMonth(month: CalendarMonth): CalendarMonth {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, monthNumber!, 1)).toISOString().slice(0, 7);
}
