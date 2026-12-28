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
