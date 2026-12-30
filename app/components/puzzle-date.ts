const puzzleDateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** A puzzle's calendar date (`YYYY-MM-DD`) as "Wed 10 Mar". */
export function formatPuzzleDate(date: string): string {
  return puzzleDateFormat.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
}

const shortPuzzleDateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A puzzle's calendar date (`YYYY-MM-DD`) as "30 Dec". */
export function formatShortPuzzleDate(date: string): string {
  return shortPuzzleDateFormat.format(new Date(`${date}T00:00:00Z`));
}
