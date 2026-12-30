import { data } from "react-router";

import { loadGameComponent } from "~/games/game-components";
import { loadDailyPuzzleInBrowser } from "~/play/daily-puzzle-client-loader";
import { dailyPuzzleMeta, type DailyPuzzlePageSummary } from "~/play/daily-puzzle-meta";
import { type DailyPuzzlePage, dailyPuzzleHeaders, loadDailyPuzzle } from "~/play/daily-puzzle.server";
import { DailyPuzzle } from "~/play/DailyPuzzle";
import { PuzzleUnavailable } from "~/play/PuzzleUnavailable";

import { findGame, type GameSlug } from "../../games/catalog";
import { isCalendarDate } from "../../server/shared/calendar-date";
import type { Route } from "./+types/game";

/** The game a page's path names. Paths are case-insensitive, as they were with a route per game: `/Target` is Target. */
function gameNamedBy(slug: string | undefined) {
  return findGame((slug ?? "").toLowerCase());
}

/**
 * Every game's pages, from the catalog: `/<game>` is today's puzzle in the player's time zone, and `/<game>/:date` the
 * puzzle for a date. A path that isn't a game's slug gets the site's 404.
 */
export function loader({ request, params }: Route.LoaderArgs) {
  const game = gameNamedBy(params.game);
  if (!game) throw data("Not a game", { status: 404 });
  return loadDailyPuzzle(request, game.slug, params.date);
}

// On a first page load, this module runs before the page hydrates: start loading the page's game now, rather than when
// hydration reaches it.
if (typeof document !== "undefined") {
  const game = gameNamedBy(window.location.pathname.split("/")[1]);
  if (game) void loadGameComponent(game.slug).catch(() => undefined);
}

/**
 * In the browser, the game's code loads alongside the page's data, so navigating to the page doesn't wait for it after
 * the data arrives. A failed load is left to the page to report (or, offline, to the data's own failure).
 */
export async function clientLoader(args: Route.ClientLoaderArgs) {
  const game = gameNamedBy(args.params.game);
  const gameLoaded = game ? loadGameComponent(game.slug).catch(() => undefined) : undefined;
  const page = await loadDailyPuzzleInBrowser(args);
  await gameLoaded;
  return page;
}

export const headers = dailyPuzzleHeaders;

export function meta({ loaderData, params }: Route.MetaArgs): Route.MetaDescriptors {
  const game = gameNamedBy(params.game);
  return game ? dailyPuzzleMeta(game.slug, pageSummary(game.slug, loaderData, params.date)) : [];
}

/**
 * What the page's tags may say: `page` is undefined when the puzzle can't be shown (locked or not out yet), which still
 * has the date in its path. Today's page links to itself, `/<game>`, rather than to the day's dated permalink.
 */
function pageSummary(
  game: GameSlug,
  page: Pick<DailyPuzzlePage<GameSlug>, "number" | "date" | "puzzleUrl"> | undefined,
  dateInPath: string | undefined,
): DailyPuzzlePageSummary {
  const isTodayPage = dateInPath === undefined;
  return {
    isTodayPage,
    number: page?.number,
    date: page?.date ?? (isCalendarDate(dateInPath) ? dateInPath : undefined),
    permalink: page && (isTodayPage ? new URL(`/${game}`, page.puzzleUrl).href : page.puzzleUrl),
  };
}

export default function GamePage({ loaderData: page }: Route.ComponentProps) {
  return <DailyPuzzle page={page} />;
}

export function ErrorBoundary({ error, params }: Route.ErrorBoundaryProps) {
  const game = gameNamedBy(params.game);
  if (!game) throw error;
  return <PuzzleUnavailable error={error} game={game.slug} />;
}
