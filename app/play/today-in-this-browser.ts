import type { CalendarDate } from "../../server/shared/calendar-date";

/** Today's date in this browser's time zone: the player's local date. */
export function todayInThisBrowser(): CalendarDate {
  const now = new Date();
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}
