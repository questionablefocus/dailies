import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { recognisePlayer } from "../../server/api/player-request";
import { createServices } from "../../server/services";
import { formatPuzzleDate } from "../components/dates";
import { gameThemes } from "../components/game-theme";
import { describePlay, type PlayStatus } from "../components/play-status";
import { loadTodaysGames, type TodaysGame } from "../home/todays-games.server";
import type { Route } from "./+types/home";

export function meta(): Route.MetaDescriptors {
  return [
    { title: "Dailies: free daily word puzzles" },
    { name: "description", content: "A new puzzle for every game, every day. Free, no ads." },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const services = createServices(env);
  const { player, headers } = await recognisePlayer(request, services, new Date());
  return data({ games: await loadTodaysGames(services, player) }, { headers });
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
    </>
  );
}

function GameCard({ game }: { game: TodaysGame }) {
  const theme = gameThemes[game.slug];
  const status = describePlay(game.slug, game.play);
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
        {game.puzzle
          ? `#${game.puzzle.number} · ${formatPuzzleDate(game.puzzle.date)}`
          : "Today's puzzle is on its way"}
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1">
        <StatusBadge status={status} slug={game.slug} />
        {status.detail && <span className="text-sm font-medium text-stone-700">{status.detail}</span>}
        {game.currentStreak > 0 && (
          <span className={`ml-auto text-sm font-medium ${theme.text}`}>{`${game.currentStreak}-day streak`}</span>
        )}
      </div>
    </Link>
  );
}

function StatusBadge({ status, slug }: { status: PlayStatus; slug: TodaysGame["slug"] }) {
  const theme = gameThemes[slug];
  const colours = {
    "not-started": theme.fill,
    "in-progress": theme.soft,
    done: "bg-stone-200 text-stone-800",
  }[status.state];
  return <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${colours}`}>{status.label}</span>;
}
