import { addDays, toCalendarDate } from "../server/shared/calendar-date";

/** The date of the puzzle published for end-to-end tests that is locked in the archive: 10 days ago in UTC, well outside the 7-day free window in any time zone. */
export function archivePuzzleDate(): string {
  return addDays(toCalendarDate(new Date()), -10);
}
