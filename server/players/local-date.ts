import { type CalendarDate, calendarDateIn, toCalendarDate } from "../shared/calendar-date";
import { legacyTimeZone, legacyTimeZoneCookieExpiryScript } from "./legacy-cookies";
import { PLAYER_COOKIE_MAX_AGE_SECONDS, readCookie } from "./player-cookie";

/** Cookie holding the browser's IANA time zone, set by a tiny inline script on every page. */
export const TIME_ZONE_COOKIE = "__Host-dailies_tz";

const LATEST_UTC_OFFSET_HOURS = 14;
const EARLIEST_UTC_OFFSET_HOURS = -12;
const MILLISECONDS_PER_HOUR = 3_600_000;

/**
 * IANA zone names ("Europe/London", "America/Argentina/Buenos_Aires", "Etc/GMT+12", "UTC"). Intl also accepts raw
 * offsets such as "-23:59", which no browser reports and which reach beyond the time zones on Earth.
 */
const IANA_TIME_ZONE_NAME = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/;

/**
 * The player's "today": the date in their time zone, or in UTC when the zone is missing or not an IANA zone.
 * Always a date that is today somewhere on Earth (UTC−12 to UTC+14), whatever the cookie says.
 */
export function playerToday(timeZone: string | undefined, now: Date): CalendarDate {
  const today = isIanaTimeZoneName(timeZone) ? calendarDateIn(timeZone, now) : undefined;
  if (!today) return toCalendarDate(now);
  // The clamp is what keeps today "today somewhere": the name check alone can't vouch for every zone Intl accepts.
  return clamp(today, earliestDateOnEarth(now), latestDateOnEarth(now));
}

/**
 * The time zone the player's browser reported, from its cookie. A first visit has no cookie yet (the page's script sets
 * it), so it falls back to the zone Cloudflare places the visitor's address in: someone opening a shared link for their
 * today gets their own date rather than UTC's. Either way, `playerToday` vets the zone.
 */
export function playerTimeZone(request: Request): string | undefined {
  return readCookie(request, TIME_ZONE_COOKIE) ?? legacyTimeZone(request) ?? cloudflareTimeZone(request);
}

/** The time zone Cloudflare places the request's address in, when it knows one. */
function cloudflareTimeZone(request: Request): string | undefined {
  const timeZone = request.cf?.timezone;
  return typeof timeZone === "string" ? timeZone : undefined;
}

/** True when `date` is "today" somewhere on Earth (UTC−12 to UTC+14) at this instant. */
export function isTodaySomewhere(date: CalendarDate, now: Date): boolean {
  return date >= earliestDateOnEarth(now) && date <= latestDateOnEarth(now);
}

export function latestDateOnEarth(now: Date): CalendarDate {
  return dateAtUtcOffset(now, LATEST_UTC_OFFSET_HOURS);
}

export function earliestDateOnEarth(now: Date): CalendarDate {
  return dateAtUtcOffset(now, EARLIEST_UTC_OFFSET_HOURS);
}

function isIanaTimeZoneName(timeZone: string | undefined): timeZone is string {
  return timeZone !== undefined && IANA_TIME_ZONE_NAME.test(timeZone);
}

function clamp(date: CalendarDate, earliest: CalendarDate, latest: CalendarDate): CalendarDate {
  if (date < earliest) return earliest;
  if (date > latest) return latest;
  return date;
}

function dateAtUtcOffset(now: Date, offsetHours: number): CalendarDate {
  return toCalendarDate(new Date(now.getTime() + offsetHours * MILLISECONDS_PER_HOUR));
}

/** Inline script for the page head that keeps the time zone cookie up to date (and clears its old, unprefixed name). */
export const timeZoneCookieScript = `document.cookie="${TIME_ZONE_COOKIE}="+encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)+";path=/;max-age=${PLAYER_COOKIE_MAX_AGE_SECONDS};samesite=lax;secure";${legacyTimeZoneCookieExpiryScript}`;
