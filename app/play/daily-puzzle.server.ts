import { env } from "cloudflare:workers";
import { data } from "react-router";

import type { GameSlug } from "../../games/catalog";
import { gameRules, type ProgressOf, publicDefinitionFor, type PublicPuzzleOf } from "../../games/rules";
import { type PlayerRequest, recognisePlayer } from "../../server/api/player-request";
import { openPuzzle, type PuzzleRefusal } from "../../server/open-puzzle";
import { createServices } from "../../server/services";
import { type CalendarDate, isCalendarDate } from "../../server/shared/calendar-date";
import type { UnavailablePuzzle } from "./PuzzleUnavailable";

/** What a daily puzzle page of game `G` renders. */
export interface DailyPuzzlePage<G extends GameSlug> {
  game: G;
  /** The puzzle as the browser gets it, without anything play there doesn't need (such as Target's solution). */
  puzzle: PublicPuzzleOf<G>;
  /** The player's saved progress, or the game's start if they haven't played. */
  progress: ProgressOf<G>;
  number: number;
  date: CalendarDate;
  /** The puzzle's permalink, `/<game>/<date>` on the origin the page was asked for, for sharing it. */
  puzzleUrl: string;
  /** This page's own link: `/<game>` on today's page, otherwise the same as `puzzleUrl`. */
  pageUrl: string;
  /** True on the game's page for today (no date in the URL), which follows the player's local date. */
  isTodayPage: boolean;
}

const UNAVAILABLE_STATUS: Record<PuzzleRefusal, number> = { not_available: 404, locked: 403 };

/** A daily puzzle page of one of the games in `G`, discriminated by `game`. */
type DailyPuzzlePageFor<G extends GameSlug> = { [K in G]: DailyPuzzlePage<K> }[G];

/**
 * Loads a game's puzzle for a page, read with the game's rules: today's in the player's time zone, or the one for
 * `requestedDate`, with the player's saved progress. Throws a 404 for a date that isn't a date, and an
 * `UnavailablePuzzle` response for a puzzle the player can't open.
 */
export async function loadDailyPuzzle<G extends GameSlug>(
  playerRequest: PlayerRequest,
  game: G,
  requestedDate: string | undefined,
) {
  const rules = gameRules[game];
  const services = createServices(env);
  const { player, headers } = await recognisePlayer(playerRequest, services, new Date());
  headers.set("Cache-Control", "private, no-store");

  const date = requestedDate ?? player.today;
  if (!isCalendarDate(date)) throw data("Not a date", { status: 404, headers });

  const opened = await openPuzzle(services, { game, date, playerId: player.playerId, playerToday: player.today });
  if (!opened.opened) {
    const unavailable: UnavailablePuzzle = { unavailable: opened.reason, isToday: date === player.today };
    throw data(unavailable, { status: UNAVAILABLE_STATUS[opened.reason], headers });
  }

  const puzzle = publicDefinitionFor(game, opened.puzzle.definition);
  if (puzzle === undefined) throw new Error(`The stored ${game} puzzle for ${date} has an invalid definition`);
  const play = await services.plays.find(player.playerId, opened.puzzle.id);
  const progress = play ? rules.parseStoredProgress(puzzle, play.progress) : rules.startProgress();
  if (progress === undefined) throw new Error(`A saved ${game} play for ${date} has invalid progress`);

  const page: DailyPuzzlePageFor<G> = {
    game,
    puzzle,
    progress,
    number: opened.puzzle.number,
    date,
    puzzleUrl: new URL(`/${game}/${date}`, playerRequest.request.url).href,
    pageUrl: new URL(requestedDate === undefined ? `/${game}` : `/${game}/${date}`, playerRequest.request.url).href,
    isTodayPage: requestedDate === undefined,
  };
  return data(page, { headers });
}

/** Sends the player's identity cookie and `Cache-Control` set by `loadDailyPuzzle`, on success or refusal. */
export function dailyPuzzleHeaders({
  loaderHeaders,
  errorHeaders,
}: {
  loaderHeaders: Headers;
  errorHeaders?: Headers;
}) {
  return errorHeaders ?? loaderHeaders;
}
