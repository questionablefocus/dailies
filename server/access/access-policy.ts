import { type CalendarDate, daysBetween } from "../shared/calendar-date";

export type PuzzleAccess = "open" | "locked" | "not_yet_available";

/** What a player has been granted beyond the free window. Granted later by an Entitlements context (payments). */
export interface Entitlements {
  archive: boolean;
}

export const NO_ENTITLEMENTS: Entitlements = { archive: false };

/** The latest 7 days of puzzles, today included, are free to everyone. */
export const FREE_WINDOW_DAYS = 7;

/** Decides whether a player may open the puzzle for `puzzleDate`, given their local date and entitlements. */
export function decideAccess(
  puzzleDate: CalendarDate,
  playerToday: CalendarDate,
  entitlements: Entitlements = NO_ENTITLEMENTS,
): PuzzleAccess {
  const age = daysBetween(puzzleDate, playerToday);
  if (age < 0) return "not_yet_available";
  if (age < FREE_WINDOW_DAYS || entitlements.archive) return "open";
  return "locked";
}
