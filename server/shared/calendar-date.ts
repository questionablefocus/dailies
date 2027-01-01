/** A day on the calendar as `YYYY-MM-DD`, with no time or time zone attached. */
export type CalendarDate = string;

/** The dates from `from` to `to`, inclusive. */
export interface DateRange {
  from: CalendarDate;
  to: CalendarDate;
}

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MILLISECONDS_PER_DAY = 86_400_000;

export function isCalendarDate(value: unknown): value is CalendarDate {
  if (typeof value !== "string" || !CALENDAR_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return toCalendarDate(new Date(startOfDayUtc(date) + days * MILLISECONDS_PER_DAY));
}

/** Whole days from `from` to `to`: positive when `to` is later. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((startOfDayUtc(to) - startOfDayUtc(from)) / MILLISECONDS_PER_DAY);
}

export function toCalendarDate(instant: Date): CalendarDate {
  return instant.toISOString().slice(0, 10);
}

/** The date at `instant` in an IANA time zone, or undefined for an unknown time zone. */
export function calendarDateIn(timeZone: string, instant: Date): CalendarDate | undefined {
  try {
    // en-CA formats dates as YYYY-MM-DD.
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
      instant,
    );
  } catch {
    return undefined;
  }
}

function startOfDayUtc(date: CalendarDate): number {
  return Date.parse(`${date}T00:00:00Z`);
}

/** Every date from `from` to `to`, both included, in order. Empty when `to` is before `from`. */
export function datesBetween(from: CalendarDate, to: CalendarDate): CalendarDate[] {
  return Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, offset) => addDays(from, offset));
}

/** Time zones on Earth run from UTC−12 to UTC+14. */
const EARLIEST_UTC_OFFSET_HOURS = -12;
const LATEST_UTC_OFFSET_HOURS = 14;
const MILLISECONDS_PER_HOUR = 3_600_000;

/**
 * The dates that are today somewhere on Earth at this instant, in order: two or three, from the date in UTC−12 to the
 * date in UTC+14.
 */
export function datesTodaySomewhere(now: Date): CalendarDate[] {
  const dateAtOffset = (hours: number) => toCalendarDate(new Date(now.getTime() + hours * MILLISECONDS_PER_HOUR));
  return datesBetween(dateAtOffset(EARLIEST_UTC_OFFSET_HOURS), dateAtOffset(LATEST_UTC_OFFSET_HOURS));
}

/** The week, Monday to Sunday, that `date` falls in. */
export function weekAround(date: CalendarDate): DateRange {
  const daysSinceMonday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = addDays(date, -daysSinceMonday);
  return { from, to: addDays(from, 6) };
}
