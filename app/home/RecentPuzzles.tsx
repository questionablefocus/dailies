import { Link } from "react-router";

import type { GameSlug } from "../../games/catalog";
import type { TodaysGame, TodaysGameOf } from "../../server/today/todays-games";
import { PlayStatusBadge } from "../components/PlayStatusBadge";
import { puzzleLabel } from "../components/puzzle-label";
import { gameUis } from "../games";

/** The last week of puzzles for each game, with how the player did on each, and a teaser for the archive. */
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
  const { theme, describePlay } = gameUis[game.slug];
  return (
    <div>
      <h3 className={`mb-1 font-semibold ${theme.text}`}>{game.name}</h3>
      {game.recent.length === 0 ? (
        <p className="text-sm text-stone-500">No puzzles yet.</p>
      ) : (
        <ul
          aria-label={`Recent ${game.name} puzzles`}
          className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white"
        >
          {game.recent.map((puzzle) => {
            const status = describePlay(puzzle.play);
            return (
              <li key={puzzle.date}>
                <Link
                  to={`/${game.slug}/${puzzle.date}`}
                  className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-stone-50"
                >
                  <span className="flex-1">{puzzleLabel(puzzle)}</span>
                  {status.state !== "not-started" && <span className="text-stone-600">{status.detail}</span>}
                  <PlayStatusBadge status={status} theme={theme} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
