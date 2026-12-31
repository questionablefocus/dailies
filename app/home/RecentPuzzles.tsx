import { Link } from "react-router";

import type { GameSlug } from "../../games/catalog";
import type { TodaysGame, TodaysGameOf } from "../../server/today/todays-games";
import { PuzzleList } from "../components/PuzzleList";
import { gameUis } from "../games";
import { GameIcon } from "../games/icons";

/** The last week of puzzles for each game, with how far the player got with each, and a link to the archive. */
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
      <p className="mt-4 text-sm">
        <Link to="/archive" className="font-medium text-stone-700 underline">
          Browse the archive
        </Link>
      </p>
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
        <PuzzleList
          game={game.slug}
          puzzles={game.recent}
          today={game.today.date}
          label={`Recent ${game.name} puzzles`}
        />
      )}
    </div>
  );
}
