import { env } from "cloudflare:workers";
import { data } from "react-router";

import type { ProgressRules } from "../../games/progress-rules";
import { recognisePlayer } from "../../server/api/player-request";
import { openPuzzle, type PuzzleRefusal } from "../../server/open-puzzle";
import { createServices } from "../../server/services";
import { type CalendarDate, isCalendarDate } from "../../server/shared/calendar-date";
import type { UnavailablePuzzle } from "./PuzzleUnavailable";

/** What a daily puzzle page renders. */
export interface DailyPuzzlePage<Puzzle, Progress> {
  puzzle: Puzzle;
  /** The player's saved progress, or the game's start if they haven't played. */
  progress: Progress;
  number: number;
  date: CalendarDate;
  /** True on the game's page for today (no date in the URL), which follows the player's local date. */
  isTodayPage: boolean;
}

const UNAVAILABLE_STATUS: Record<PuzzleRefusal, number> = { not_available: 404, locked: 403 };

/**
 * Loads a game's puzzle for a page: today's in the player's time zone, or the one for `requestedDate`, with the
 * player's saved progress. Throws a 404 for a date that isn't a date, and an `UnavailablePuzzle` response for a
 * puzzle the player can't open.
 */
export async function loadDailyPuzzle<Puzzle, Progress>(
  request: Request,
  requestedDate: string | undefined,
  rules: ProgressRules<Puzzle, Progress>,
) {
  const { game } = rules;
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

  const puzzle = rules.parsePuzzle(opened.puzzle.definition);
  if (puzzle === undefined) throw new Error(`The stored ${game} puzzle for ${date} has an invalid definition`);
  const play = await services.plays.find(player.playerId, opened.puzzle.id);
  const progress = play ? rules.parseStoredProgress(puzzle, play.progress) : rules.startProgress();
  if (progress === undefined) throw new Error(`A saved ${game} play for ${date} has invalid progress`);

  const page: DailyPuzzlePage<Puzzle, Progress> = {
    puzzle,
    progress,
    number: opened.puzzle.number,
    date,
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
