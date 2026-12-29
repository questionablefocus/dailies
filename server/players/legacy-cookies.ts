import { readCookie } from "./player-cookie";

/**
 * Cookies from before they took the __Host- prefix, still read so nobody's progress or local date is lost when the
 * names change. Remove this module after 2028-02-03, once every cookie set under an old name (400 days, the last on
 * the day of the switch) has expired.
 */
const LEGACY_TIME_ZONE_COOKIE = "dailies_tz";

/** The time zone in the old cookie, for a browser that hasn't set the __Host- one yet. */
export function legacyTimeZone(request: Request): string | undefined {
  return readCookie(request, LEGACY_TIME_ZONE_COOKIE);
}

/** Inline script that expires the old time zone cookie. */
export const legacyTimeZoneCookieExpiryScript = `document.cookie="${LEGACY_TIME_ZONE_COOKIE}=;path=/;max-age=0"`;
