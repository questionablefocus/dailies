import { Link } from "react-router";

import type { GameSlug } from "../../games/catalog";
import type { PuzzleWithPlay } from "../../server/puzzles-with-plays";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { gameUis } from "../games";
import { playStateOf } from "../games/play-status";
import { PlayStateBadge } from "./PlayStateBadge";
import { relativeDay } from "./puzzle-date";

/**
 * A list of a game's puzzles, each a row linking to its page with its day and how far the player got with it: Recent
 * puzzles on the home page and the archive's months.
 */
export function PuzzleList({
  game,
  puzzles,
  today,
  label,
}: {
  game: GameSlug;
  puzzles: readonly PuzzleWithPlay<GameSlug>[];
  /** The player's today, which the days are shown relative to. */
  today: CalendarDate;
  label: string;
}) {
  const { theme } = gameUis[game];
  return (
    <ul aria-label={label} className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
      {puzzles.map((puzzle) => (
        <li key={puzzle.date}>
          <Link
            to={`/${game}/${puzzle.date}`}
            className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm hover:bg-stone-50"
          >
            <PuzzleDay date={puzzle.date} today={today} />
            {/* Keeps the day and the badge apart in the link's accessible name, with or without CSS. */}{" "}
            <PlayStateBadge state={playStateOf(puzzle.play)} theme={theme} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A puzzle's day, shown short ("Mon") and read out with its full date ("Mon 28 Dec"). */
function PuzzleDay({ date, today }: { date: CalendarDate; today: CalendarDate }) {
  const day = relativeDay(date, today);
  return (
    <time dateTime={date} className="flex-1">
      <span aria-hidden="true">{day.shown}</span>
      <span className="sr-only">{day.spoken}</span>
    </time>
  );
}
