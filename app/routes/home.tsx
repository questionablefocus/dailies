import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import type { GameSlug } from "../../games/catalog";
import { recognisePlayer } from "../../server/api/player-request";
import { createServices } from "../../server/services";
import { todaysGames, type TodaysGameOf } from "../../server/today/todays-games";
import { PlayStatusBadge } from "../components/PlayStatusBadge";
import { puzzleLabel } from "../components/puzzle-label";
import { gameUis } from "../games";
import { RecentPuzzles } from "../home/RecentPuzzles";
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

export async function loader({ request }: Route.LoaderArgs) {
  const services = createServices(env);
  const { player, headers: identityCookie } = await recognisePlayer(request, services, new Date());
  return data({ games: await todaysGames(services, player) }, { headers: identityCookie });
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <h1 className="sr-only">Dailies</h1>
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
  const { theme, describePlay } = gameUis[game.slug];
  const status = describePlay(game.today.play);
  const { number, date } = game.today;
  return (
    <Link
      to={`/${game.slug}`}
      className={`flex h-full flex-col gap-3 rounded-lg border border-t-4 border-stone-200 bg-white p-4 shadow-sm hover:border-stone-400 ${theme.accent}`}
    >
      <div>
        <h2 className="text-lg font-semibold">{game.name}</h2>
        <p className="mt-1 text-stone-600">{game.tagline}</p>
      </div>
      <p className="text-sm text-stone-500">
        {number === null ? "Today's puzzle is on its way" : puzzleLabel({ number, date })}
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1">
        <PlayStatusBadge status={status} theme={theme} />
        {status.state !== "not-started" && <span className="text-sm font-medium text-stone-700">{status.detail}</span>}
        {game.currentStreak > 0 && (
          <span className={`ml-auto text-sm font-medium ${theme.text}`}>{`${game.currentStreak}-day streak`}</span>
        )}
      </div>
    </Link>
  );
}
