import { findGame } from "../games/catalog";
import type { PublishedPuzzle } from "./puzzles/puzzle-catalog";
import type { Services } from "./services";
import { type CalendarDate, isCalendarDate } from "./shared/calendar-date";

export type PuzzleRefusal = "unknown_game" | "invalid_date" | "not_available" | "locked";

export type OpenedPuzzle = { opened: true; puzzle: PublishedPuzzle } | { opened: false; reason: PuzzleRefusal };

/**
 * Finds a game's puzzle for a date, if this player may open it. A future or unpublished puzzle is `not_available`;
 * a published puzzle outside the player's free window is `locked`.
 */
export async function openPuzzle(
  services: Services,
  request: { game: string; date: string; playerId: string; playerToday: CalendarDate },
): Promise<OpenedPuzzle> {
  const game = findGame(request.game);
  if (!game) return { opened: false, reason: "unknown_game" };
  if (!isCalendarDate(request.date)) return { opened: false, reason: "invalid_date" };

  const access = await services.access.toPuzzle(request.playerId, request.date, request.playerToday);
  if (access === "not_yet_available") return { opened: false, reason: "not_available" };
  const puzzle = await services.puzzles.find(game.slug, request.date);
  if (!puzzle) return { opened: false, reason: "not_available" };
  if (access === "locked") return { opened: false, reason: "locked" };
  return { opened: true, puzzle };
}
