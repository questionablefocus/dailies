import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { games } from "../../games/catalog";
import { recognisePlayer } from "../../server/api/player-request";
import { createServices } from "../../server/services";
import { KeepYourStreakPrompt } from "../auth/KeepYourStreakPrompt";
import { playerRequest } from "../auth/session-context";
import { gameUis } from "../games";
import { afterSendingUnsentProgress } from "../play/send-progress-before-reading";
import { GameStatsSection } from "../stats/GameStatsSection";
import type { Route } from "./+types/stats";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Your stats | Dailies" }];
}

/** The page shows this player's stats, so it must never be cached or shared. */
export function headers(): HeadersInit {
  return { "Cache-Control": "private, no-store" };
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const services = createServices(env);
  const { player, headers: identityCookie } = await recognisePlayer(
    playerRequest(request, context),
    services,
    new Date(),
  );
  return data({ games: await services.stats.forPlayer(player.playerId, player.today) }, { headers: identityCookie });
}

/** Moves made on a game page just before coming here are sent before this page reads the player's progress. */
export function clientLoader(args: Route.ClientLoaderArgs) {
  return afterSendingUnsentProgress(args);
}

export default function StatsPage({ loaderData }: Route.ComponentProps) {
  const hasPlayed = loaderData.games.some((stats) => stats.puzzlesPlayed > 0);
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Your stats</h1>
      <KeepYourStreakPrompt />
      {hasPlayed ? (
        <div className="grid gap-4">
          {loaderData.games.map((stats) => (
            <GameStatsSection key={stats.game} stats={stats} />
          ))}
        </div>
      ) : (
        <NoStatsYet />
      )}
    </>
  );
}

function NoStatsYet() {
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      <p className="font-semibold">No stats yet</p>
      <p className="mt-1 text-stone-600">Play today's puzzles and your streaks and stats will show up here.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {games.map((game) => (
          <li key={game.slug}>
            <Link
              to={`/${game.slug}`}
              className={`inline-block rounded-full px-4 py-1 font-semibold ${gameUis[game.slug].theme.fill}`}
            >
              {`Play ${game.name}`}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
