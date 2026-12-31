import { data } from "react-router";

import { type GameBundleRenderer, gameBundleRenderers, loadGameBundle } from "~/games/game-components";
import { loadDailyPuzzleInBrowser } from "~/play/daily-puzzle-client-loader";
import { dailyPuzzleMeta, type DailyPuzzlePageSummary } from "~/play/daily-puzzle-meta";
import { type DailyPuzzlePage, dailyPuzzleHeaders, loadDailyPuzzle } from "~/play/daily-puzzle.server";
import { DailyPuzzle } from "~/play/DailyPuzzle";
import { PuzzleUnavailable } from "~/play/PuzzleUnavailable";

import { gameNamedBy, type GameSlug } from "../../games/catalog";
import { isCalendarDate } from "../../server/shared/calendar-date";
import { playerRequest } from "../auth/session-context";
import type { Route } from "./+types/game";

/**
 * Every game's pages, from the catalog: `/<game>` is today's puzzle in the player's time zone, and `/<game>/:date` the
 * puzzle for a date. A path that isn't a game's slug gets the site's 404.
 */
export function loader({ request, params, context }: Route.LoaderArgs) {
  const game = gameNamedBy(params.game);
  if (!game) throw data("Not a game", { status: 404 });
  return loadDailyPuzzle(playerRequest(request, context), game.slug, params.date);
}

// On a first page load, this module runs before the page hydrates: start loading the page's game now, rather than when
// hydration reaches it.
if (typeof document !== "undefined") {
  const game = gameNamedBy(window.location.pathname.split("/")[1]);
  if (game) void loadGameBundle(game.slug).catch(() => undefined);
}

/**
 * In the browser, the game's code loads alongside the page's data, so navigating to the page doesn't wait for it after
 * the data arrives. A failed load is left to the page to report (or, offline, to the data's own failure).
 */
export async function clientLoader(args: Route.ClientLoaderArgs) {
  const game = gameNamedBy(args.params.game);
  const gameLoaded = game ? loadGameBundle(game.slug).catch(() => undefined) : undefined;
  const page = await loadDailyPuzzleInBrowser(args);
  await gameLoaded;
  return page;
}

export const headers = dailyPuzzleHeaders;

export function meta({ loaderData, params }: Route.MetaArgs): Route.MetaDescriptors {
  const game = gameNamedBy(params.game);
  return game ? dailyPuzzleMeta(game.slug, pageSummary(loaderData, params.date)) : [];
}

/**
 * What the page's tags may say: `page` is undefined when the puzzle can't be shown (locked or not out yet), which still
 * has the date in its path.
 */
function pageSummary(
  page: Pick<DailyPuzzlePage<GameSlug>, "date" | "pageUrl"> | undefined,
  dateInPath: string | undefined,
): DailyPuzzlePageSummary {
  return {
    isTodayPage: dateInPath === undefined,
    date: page?.date ?? (isCalendarDate(dateInPath) ? dateInPath : undefined),
    permalink: page?.pageUrl,
  };
}

export default function GamePage({ loaderData: page }: Route.ComponentProps) {
  return <LoadedDailyPuzzle page={page} />;
}

function LoadedDailyPuzzle<G extends GameSlug>({ page }: { page: DailyPuzzlePage<G> }) {
  const WithBundle: GameBundleRenderer<G> = gameBundleRenderers[page.game];
  return <WithBundle>{(bundle) => <DailyPuzzle page={page} bundle={bundle} />}</WithBundle>;
}

export function ErrorBoundary({ error, params }: Route.ErrorBoundaryProps) {
  const game = gameNamedBy(params.game);
  if (!game) throw error;
  return <PuzzleUnavailable error={error} game={game.slug} />;
}
