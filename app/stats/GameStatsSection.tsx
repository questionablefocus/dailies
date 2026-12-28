import { Link } from "react-router";

import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { PlayerGameStatsOf } from "../../server/stats/stats";
import { StatTiles } from "../components/StatTiles";
import { gameUis } from "../games";

/** One game's section of the stats page: the streaks every game has, then that game's own stats. */
export function GameStatsSection<G extends GameSlug>({ stats }: { stats: PlayerGameStatsOf<G> }) {
  const game = gameBySlug[stats.game];
  const { theme, PlayerStatsDetail } = gameUis[stats.game];
  return (
    <section
      aria-labelledby={`${game.slug}-stats`}
      className={`rounded-lg border border-t-4 border-stone-200 bg-white p-4 shadow-sm ${theme.accent}`}
    >
      <h2 id={`${game.slug}-stats`} className="text-lg font-semibold">
        {game.name}
      </h2>
      {stats.puzzlesPlayed === 0 ? (
        <p className="mt-2 text-stone-600">
          {`You haven't played ${game.name} yet. `}
          <Link to={`/${game.slug}`} className={`font-semibold underline ${theme.text}`}>
            {`Play today's ${game.name}`}
          </Link>
        </p>
      ) : (
        <>
          <StatTiles
            tiles={[
              ["Played", stats.puzzlesPlayed],
              ["Current streak", stats.currentStreak],
              ["Best streak", stats.bestStreak],
            ]}
          />
          <PlayerStatsDetail stats={stats} />
        </>
      )}
    </section>
  );
}
