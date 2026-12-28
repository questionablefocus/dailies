import { type CalendarDate, toCalendarDate } from "../shared/calendar-date";

/** Cookie holding the browser's IANA time zone, set by a tiny inline script on every page. */
export const TIME_ZONE_COOKIE = "dailies_tz";

const LATEST_UTC_OFFSET_HOURS = 14;
const EARLIEST_UTC_OFFSET_HOURS = -12;
const MILLISECONDS_PER_HOUR = 3_600_000;

/**
 * The player's "today": the date in their time zone, or in UTC when the zone is missing or unknown.
 * Never later than the date anywhere on Earth (UTC+14).
 */
export function playerToday(timeZone: string | undefined, now: Date): CalendarDate {
  const today = timeZone ? dateInTimeZone(timeZone, now) : undefined;
  const latest = latestDateOnEarth(now);
  if (!today) return toCalendarDate(now);
  return today > latest ? latest : today;
}

/** True when `date` is "today" somewhere on Earth (UTC−12 to UTC+14) at this instant. */
export function isTodaySomewhere(date: CalendarDate, now: Date): boolean {
  return date >= earliestDateOnEarth(now) && date <= latestDateOnEarth(now);
}

export function latestDateOnEarth(now: Date): CalendarDate {
  return dateAtUtcOffset(now, LATEST_UTC_OFFSET_HOURS);
}

function earliestDateOnEarth(now: Date): CalendarDate {
  return dateAtUtcOffset(now, EARLIEST_UTC_OFFSET_HOURS);
}

function dateAtUtcOffset(now: Date, offsetHours: number): CalendarDate {
  return toCalendarDate(new Date(now.getTime() + offsetHours * MILLISECONDS_PER_HOUR));
}

function dateInTimeZone(timeZone: string, now: Date): CalendarDate | undefined {
  try {
    // en-CA formats dates as YYYY-MM-DD.
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
      now,
    );
  } catch {
    return undefined;
  }
}

/** Inline script for the page head that keeps the time zone cookie up to date. */
export const timeZoneCookieScript = `document.cookie="${TIME_ZONE_COOKIE}="+encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)+";path=/;max-age=34560000;samesite=lax;secure"`;
