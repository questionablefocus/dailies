import { useEffect, useRef } from "react";
import { useRevalidator } from "react-router";

import type { CalendarDate } from "../../server/shared/calendar-date";
import { todayInThisBrowser } from "../dates/today-in-this-browser";

/**
 * For a page that shows the player's today (`date`, the server's idea of it), reloads its data whenever the date in
 * this browser isn't the page's: once hydrated (on a first visit the server doesn't know the player's time zone yet,
 * so it showed today in UTC), and whenever the player comes back to the tab or the browser comes back online (it may
 * have been left open overnight). Reloads at most once for each date, so events firing together, or a server that
 * still disagrees, don't repeat it. Does nothing while `followsToday` is false.
 */
export function useTodayInThisBrowser({ followsToday, date }: { followsToday: boolean; date: CalendarDate }) {
  const { revalidate } = useRevalidator();
  const reloadedFor = useRef<CalendarDate>(undefined);

  useEffect(() => {
    if (!followsToday) return undefined;
    const reloadIfTheDateChanged = () => {
      const today = todayInThisBrowser();
      if (today === date || today === reloadedFor.current || !navigator.onLine) return;
      reloadedFor.current = today;
      void revalidate();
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
