/**
 * Cookies from before they took the __Host- prefix, still read while browsers may hold them under their old names.
 * Each is removed once the last cookie set under its old name (400 days, set up to the day of its switch) has expired.
 */
import { readCookie } from "./player-cookie";

/** Remove after 2028-02-03 (400 days after the switch on 2026-12-30; move it on if the deploy slips). */
const LEGACY_TIME_ZONE_COOKIE = "dailies_tz";

/** The time zone in the old cookie, for a browser that hasn't set the __Host- one yet. */
export function legacyTimeZone(request: Request): string | undefined {
  return readCookie(request, LEGACY_TIME_ZONE_COOKIE);
}

/** Inline script that expires the old time zone cookie. */
export const legacyTimeZoneCookieExpiryScript = `document.cookie="${LEGACY_TIME_ZONE_COOKIE}=;path=/;max-age=0"`;
