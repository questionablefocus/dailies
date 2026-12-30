import { Link } from "react-router";

import type { GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../../server/shared/calendar-date";
import type { TodaysGame, TodaysGameOf } from "../../server/today/todays-games";
import { PlayStateBadge } from "../components/PlayStateBadge";
import { relativeDay } from "../components/puzzle-date";
import { gameUis } from "../games";
import { GameIcon } from "../games/icons";
import { playStateOf } from "../games/play-status";

/** The last week of puzzles for each game, with how far the player got with each, and a teaser for the archive. */
export function RecentPuzzles({ games }: { games: readonly TodaysGame[] }) {
  return (
    <section aria-labelledby="recent-puzzles" className="mt-8">
      <h2 id="recent-puzzles" className="mb-3 text-lg font-semibold">
        Recent puzzles
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {games.map((game) => (
          <GameRecentPuzzles key={game.slug} game={game} />
        ))}
      </div>
      <p className="mt-4 text-sm text-stone-500">Older puzzles: archive coming soon</p>
    </section>
  );
}

function GameRecentPuzzles<G extends GameSlug>({ game }: { game: TodaysGameOf<G> }) {
  const { theme } = gameUis[game.slug];
  return (
    <div>
      <h3 className={`mb-1 flex items-center gap-1.5 font-semibold ${theme.text}`}>
        <GameIcon game={game.slug} className="size-5 shrink-0" />
        {game.name}
      </h3>
      {game.recent.length === 0 ? (
        <p className="text-sm text-stone-500">No puzzles yet.</p>
      ) : (
        <ul
          aria-label={`Recent ${game.name} puzzles`}
          className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white"
        >
          {game.recent.map((puzzle) => (
            <li key={puzzle.date}>
              <Link
                to={`/${game.slug}/${puzzle.date}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm hover:bg-stone-50"
              >
                <RecentDay date={puzzle.date} today={game.today.date} />
                <PlayStateBadge state={playStateOf(puzzle.play)} theme={theme} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A recent puzzle's day, shown short ("Mon") and read out with its full date ("Mon 28 Dec"). */
function RecentDay({ date, today }: { date: CalendarDate; today: CalendarDate }) {
  const day = relativeDay(date, today);
  return (
    <time dateTime={date} className="flex-1">
      <span aria-hidden="true">{day.shown}</span>
      <span className="sr-only">{day.spoken}</span>
    </time>
  );
}
