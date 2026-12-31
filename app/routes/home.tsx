import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import type { GameSlug } from "../../games/catalog";
import { recognisePlayer } from "../../server/api/player-request";
import { createServices } from "../../server/services";
import { todaysGames, type TodaysGameOf } from "../../server/today/todays-games";
import { playerRequest } from "../auth/session-context";
import { PlayStateBadge } from "../components/PlayStateBadge";
import { formatLongDay } from "../components/puzzle-date";
import { gameUis } from "../games";
import { GameIcon } from "../games/icons";
import { playStateOf } from "../games/play-status";
import { RecentPuzzles } from "../home/RecentPuzzles";
import { useTodayInThisBrowser } from "../hooks/useTodayInThisBrowser";
import { afterSendingUnsentProgress } from "../play/send-progress-before-reading";
import type { Route } from "./+types/home";

export function meta(): Route.MetaDescriptors {
  return [
    { title: "Dailies: free daily word puzzles" },
    { name: "description", content: "A new puzzle for every game, every day. Free, no ads." },
  ];
}

/** The page shows this player's progress, so it must never be cached or shared. */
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
  return data({ today: player.today, games: await todaysGames(services, player) }, { headers: identityCookie });
}

/** Moves made on a game page just before coming here are sent before this page reads the player's progress. */
export function clientLoader(args: Route.ClientLoaderArgs) {
  return afterSendingUnsentProgress(args);
}

export default function Home({ loaderData }: Route.ComponentProps) {
  useTodayInThisBrowser({ followsToday: true, date: loaderData.today });
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold text-stone-700">
        <span className="sr-only">Dailies: </span>
        <time dateTime={loaderData.today}>{formatLongDay(loaderData.today)}</time>
      </h1>
      <ul className="grid gap-4 sm:grid-cols-2">
        {loaderData.games.map((game) => (
          <li key={game.slug}>
            <GameCard game={game} />
          </li>
        ))}
      </ul>
      <RecentPuzzles games={loaderData.games} />
    </>
  );
}

function GameCard<G extends GameSlug>({ game }: { game: TodaysGameOf<G> }) {
  const { theme } = gameUis[game.slug];
  const { puzzle } = game.today;
  return (
    <Link
      to={`/${game.slug}`}
      className="flex h-full flex-col gap-3 rounded-lg border border-stone-200 bg-white p-4 shadow-sm hover:border-stone-400"
    >
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <GameIcon game={game.slug} />
          {game.name}
        </h2>
        <p className="mt-1 text-stone-600">{game.tagline}</p>
      </div>
      {puzzle === null && <p className="text-sm text-stone-500">Today's puzzle is on its way</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1">
        <PlayStateBadge state={playStateOf(puzzle?.play ?? null)} theme={theme} />
        {game.currentStreak > 0 && (
          <span className={`ml-auto text-sm font-medium ${theme.text}`}>{`${game.currentStreak}-day streak`}</span>
        )}
      </div>
    </Link>
  );
}
