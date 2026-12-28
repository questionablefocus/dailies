import { env } from "cloudflare:workers";
import { data } from "react-router";

import type { GameSlug } from "../../games/catalog";
import { recognisePlayer } from "../../server/api/player-request";
import { openPuzzle, type PuzzleRefusal } from "../../server/open-puzzle";
import { createServices } from "../../server/services";
import { isCalendarDate } from "../../server/shared/calendar-date";
import type { UnavailablePuzzle } from "./PuzzleUnavailable";

/** What a daily puzzle page renders. */
export interface DailyPuzzleData<Puzzle> {
  puzzle: Puzzle;
  number: number;
  date: string;
  /** True on the game's page for today (no date in the URL), which follows the player's local date. */
  isTodayPage: boolean;
  /** The player's saved progress, for the game's rules to parse. */
  savedProgress: unknown;
}

const UNAVAILABLE_STATUS: Record<PuzzleRefusal, number> = { not_available: 404, locked: 403 };

/**
 * Loads a game's puzzle for a page: today's in the player's time zone, or the one for `requestedDate`, with the
 * player's saved progress. Throws a 404 for a date that isn't a date, and an `UnavailablePuzzle` response for a
 * puzzle the player can't open.
 */
export async function loadDailyPuzzle<Puzzle>(
  request: Request,
  requestedDate: string | undefined,
  game: GameSlug,
  parsePuzzle: (definition: unknown) => Puzzle | undefined,
) {
  const services = createServices(env);
  const { player, headers } = await recognisePlayer(request, services, new Date());
  headers.set("Cache-Control", "private, no-store");

  const date = requestedDate ?? player.today;
  if (!isCalendarDate(date)) throw data("Not a date", { status: 404, headers });

  const opened = await openPuzzle(services, { game, date, playerId: player.playerId, playerToday: player.today });
  if (!opened.opened) {
    const unavailable: UnavailablePuzzle = { unavailable: opened.reason, isToday: date === player.today };
    throw data(unavailable, { status: UNAVAILABLE_STATUS[opened.reason], headers });
  }

  const puzzle = parsePuzzle(opened.puzzle.definition);
  if (puzzle === undefined) throw new Error(`The stored ${game} puzzle for ${date} has an invalid definition`);
  const play = await services.plays.find(player.playerId, opened.puzzle.id);
  const page: DailyPuzzleData<Puzzle> = {
    puzzle,
    number: opened.puzzle.number,
    date,
    isTodayPage: requestedDate === undefined,
    savedProgress: play?.progress ?? null,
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
