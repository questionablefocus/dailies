import { useEffect, useRef } from "react";
import { useRevalidator } from "react-router";

import { TIME_ZONE_COOKIE } from "../../server/players/local-date";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { todayInThisBrowser } from "../dates/today-in-this-browser";

let lastObservedTimeZone: string | undefined;

/**
 * Keeps the browser's time zone cookie current when the device's time zone changes mid-session (or the cookie was
 * cleared), so revalidating sends the new zone to the server.
 */
function refreshTimeZoneCookieIfNeeded() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!timeZone) return;
  const cookieMissing = !document.cookie.includes(`${TIME_ZONE_COOKIE}=`);
  if (lastObservedTimeZone === undefined) {
    lastObservedTimeZone = timeZone;
    if (!cookieMissing) return;
  } else if (timeZone === lastObservedTimeZone && !cookieMissing) {
    return;
  }
  lastObservedTimeZone = timeZone;
  document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(timeZone)};path=/;max-age=34560000;samesite=lax;secure`;
}

/**
 * For a page that shows the player's today (`date`, the server's idea of it), reloads its data whenever the date in
 * this browser isn't the page's: once hydrated (on a first visit the browser hasn't reported its time zone yet, so the
 * server went by the zone Cloudflare places the visitor's address in, or UTC, which may be another day), and whenever
 * the player comes back to the tab or the browser comes back online (it may have been left open overnight). Reloads at
 * most once for each date, so events firing together, or a server that still disagrees, don't repeat it; a transient
 * failure clears the guard so a later event can try again. Does nothing while `followsToday` is false.
 */
export function useTodayInThisBrowser({ followsToday, date }: { followsToday: boolean; date: CalendarDate }) {
  const { revalidate } = useRevalidator();
  const reloadedFor = useRef<CalendarDate>(undefined);

  useEffect(() => {
    if (!followsToday) return undefined;
    const reloadIfTheDateChanged = () => {
      refreshTimeZoneCookieIfNeeded();
      const today = todayInThisBrowser();
      if (today === date || today === reloadedFor.current || !navigator.onLine) return;
      reloadedFor.current = today;
      Promise.resolve(revalidate()).catch(() => {
        if (reloadedFor.current === today) reloadedFor.current = undefined;
      });
    };
    const reloadIfVisibleAgain = () => {
      if (document.visibilityState === "visible") reloadIfTheDateChanged();
    };
    reloadIfTheDateChanged();
    document.addEventListener("visibilitychange", reloadIfVisibleAgain);
    window.addEventListener("focus", reloadIfTheDateChanged);
    window.addEventListener("online", reloadIfTheDateChanged);
    return () => {
      document.removeEventListener("visibilitychange", reloadIfVisibleAgain);
      window.removeEventListener("focus", reloadIfTheDateChanged);
      window.removeEventListener("online", reloadIfTheDateChanged);
    };
  }, [followsToday, date, revalidate]);
}
