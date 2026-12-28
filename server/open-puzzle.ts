import type { GameSlug } from "../games/catalog";
import type { PublishedPuzzle } from "./puzzles/puzzle-catalog";
import type { Services } from "./services";
import type { CalendarDate } from "./shared/calendar-date";

export type PuzzleRefusal = "not_available" | "locked";

export type OpenedPuzzle = { opened: true; puzzle: PublishedPuzzle } | { opened: false; reason: PuzzleRefusal };

export interface PuzzleToOpen {
  game: GameSlug;
  date: CalendarDate;
  playerId: string;
  /** The player's local date. */
  playerToday: CalendarDate;
}

/**
 * Finds a game's puzzle for a date, if this player may open it. A future or unpublished puzzle is `not_available`;
 * a published puzzle outside the player's free window is `locked`.
 */
export async function openPuzzle(
  { access, puzzles }: Pick<Services, "access" | "puzzles">,
  { game, date, playerId, playerToday }: PuzzleToOpen,
): Promise<OpenedPuzzle> {
  const decision = await access.toPuzzle(playerId, date, playerToday);
  if (decision === "not_yet_available") return { opened: false, reason: "not_available" };
  const puzzle = await puzzles.find(game, date);
  if (!puzzle) return { opened: false, reason: "not_available" };
  if (decision === "locked") return { opened: false, reason: "locked" };
  return { opened: true, puzzle };
}
