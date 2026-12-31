import { env } from "cloudflare:workers";
import { data, Link } from "react-router";

import { type Game, games } from "../../games/catalog";
import { recognisePlayer } from "../../server/api/player-request";
import { hasLaunched } from "../../server/archive/launched";
import { createServices } from "../../server/services";
import { gameArchivePath } from "../archive/archive-paths";
import { playerRequest } from "../auth/session-context";
import { formatDateWithYear } from "../components/puzzle-date";
import { GameIcon } from "../games/icons";
import type { Route } from "./+types/archive";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Archive | Dailies" }];
}

/** The page depends on the player's today, so it isn't shared. */
export function headers(): HeadersInit {
  return { "Cache-Control": "private, no-store" };
}

/**
 * The archive's front page: every game, linking to its archive. No query of its own: the games and their first puzzles
 * are the catalog's, and a game that hasn't launched by the player's today is listed as coming soon.
 */
export async function loader({ request, context }: Route.LoaderArgs) {
  const services = createServices(env);
  const { player, headers: identityCookie } = await recognisePlayer(
    playerRequest(request, context),
    services,
    new Date(),
  );
  const launched = games.filter((game) => hasLaunched(game.slug, player.today)).map((game) => game.slug);
  return data({ launched }, { headers: identityCookie });
}

export default function ArchivePage({ loaderData }: Route.ComponentProps) {
  const launched = new Set(loaderData.launched);
  return (
    <>
      <h1 className="text-2xl font-semibold">Archive</h1>
      <p className="mt-1 mb-4 text-stone-600">Every puzzle so far. Free to play for now.</p>
      <ul aria-label="Games" className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
        {games.map((game) => (
          <li key={game.slug}>
            {launched.has(game.slug) ? (
              <Link to={gameArchivePath(game.slug)} className="block px-4 py-3 hover:bg-stone-50">
                <GameSummary game={game} note={`Since ${formatDateWithYear(game.firstPuzzleDate)}`} />
              </Link>
            ) : (
              <div className="px-4 py-3">
                <GameSummary game={game} note="Coming soon" />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function GameSummary({ game, note }: { game: Game; note: string }) {
  return (
    <>
      <span className="flex items-center gap-2 font-semibold">
        <GameIcon game={game.slug} className="size-5 shrink-0" />
        {game.name}
      </span>
      <span className="mt-0.5 block text-sm text-stone-600">{game.tagline}</span>
      <span className="mt-0.5 block text-sm text-stone-500">{note}</span>
    </>
  );
}
