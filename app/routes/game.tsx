import { data } from "react-router";

import { loadDailyPuzzleInBrowser } from "~/play/daily-puzzle-client-loader";
import { dailyPuzzleHeaders, loadDailyPuzzle } from "~/play/daily-puzzle.server";
import { DailyPuzzle, dailyPuzzleTitle } from "~/play/DailyPuzzle";
import { PuzzleUnavailable } from "~/play/PuzzleUnavailable";

import { findGame } from "../../games/catalog";
import type { Route } from "./+types/game";

/**
 * Every game's pages, from the catalog: `/<game>` is today's puzzle in the player's time zone, and `/<game>/:date` the
 * puzzle for a date. A path that isn't a game's slug gets the site's 404.
 */
export function loader({ request, params }: Route.LoaderArgs) {
  const game = findGame(params.game);
  if (!game) throw data("Not a game", { status: 404 });
  return loadDailyPuzzle(request, game.slug, params.date);
}

export const clientLoader = (args: Route.ClientLoaderArgs) => loadDailyPuzzleInBrowser(args);

export const headers = dailyPuzzleHeaders;

export function meta({ loaderData, params }: Route.MetaArgs): Route.MetaDescriptors {
  const game = findGame(params.game);
  return game ? [{ title: dailyPuzzleTitle(game.slug, loaderData) }] : [];
}

export default function GamePage({ loaderData: page }: Route.ComponentProps) {
  return <DailyPuzzle page={page} />;
}

export function ErrorBoundary({ error, params }: Route.ErrorBoundaryProps) {
  const game = findGame(params.game ?? "");
  if (!game) throw error;
  return <PuzzleUnavailable error={error} game={game.slug} />;
}
