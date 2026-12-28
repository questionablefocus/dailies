const PUZZLE_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** For example "30 Dec". */
export function formatPuzzleDate(date: string): string {
  return PUZZLE_DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));
}

/** The page heading for a daily puzzle, for example "Wordsmith #3 · 30 Dec". */
export function PuzzleHeading({ gameName, number, date }: { gameName: string; number: number; date: string }) {
  return (
    <h1 className="mb-4 text-2xl font-semibold">
      {`${gameName} `}
      <span className="font-normal text-stone-500">{`#${number} · ${formatPuzzleDate(date)}`}</span>
    </h1>
  );
}
