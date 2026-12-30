/** `YYYY-MM-DD`; a day that doesn't exist, such as 30 February, is caught by reading it back. */
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The weekday of a date (`YYYY-MM-DD`) itself, with no time zone, as `getUTCDay()` numbers it: 0 is Sunday. For games
 * whose puzzles change through the week, so the generator, validator and UI always agree. Throws if it isn't a date.
 */
export function weekdayOf(date: string): number {
  const midnight = new Date(`${date}T00:00:00Z`);
  if (!CALENDAR_DATE.test(date) || Number.isNaN(midnight.getTime()) || !midnight.toISOString().startsWith(date)) {
    throw new Error(`Not a date: "${date}"`);
  }
  return midnight.getUTCDay();
}
