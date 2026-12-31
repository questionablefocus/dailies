import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { PlayerContext } from "../players/player-identity";
import { type PuzzleWithPlay, puzzlesWithPlaysBetween } from "../puzzles-with-plays";
import type { Services } from "../services";
import type { CalendarDate, DateRange } from "../shared/calendar-date";
import { type CalendarMonth, firstDayOf, lastDayOf, monthOf, monthsBetween } from "../shared/calendar-month";

/** One game's archive for one month, or word that its first puzzle is after the player's today. */
export type ArchiveMonth =
  | { launched: false; game: GameSlug }
  | {
      launched: true;
      game: GameSlug;
      /** The player's today. */
      today: CalendarDate;
      /** The month shown. */
      month: CalendarMonth;
      /** The month's published puzzles, up to the player's today, newest first, with the player's plays. */
      puzzles: PuzzleWithPlay<GameSlug>[];
      /** Every month the game has had puzzles in by the player's today, oldest first. */
      months: CalendarMonth[];
    };

/**
 * A game's archive for `requestedMonth`, or for the month of the player's today when none is asked for. Undefined for
 * a month the game has had no puzzles in by the player's today (before its first, or after today). Reads one month of
 * the game's puzzles and the player's plays of them, so a page costs the same however long the archive gets.
 */
export async function archiveMonth(
  services: Services,
  player: PlayerContext,
  game: GameSlug,
  requestedMonth: CalendarMonth | undefined,
): Promise<ArchiveMonth | undefined> {
  const { firstPuzzleDate } = gameBySlug[game];
  if (player.today < firstPuzzleDate) return requestedMonth === undefined ? { launched: false, game } : undefined;

  const months = monthsBetween(monthOf(firstPuzzleDate), monthOf(player.today));
  const month = requestedMonth ?? monthOf(player.today);
  if (!months.includes(month)) return undefined;
  const dates = datesShownIn(month, firstPuzzleDate, player.today);
  const puzzles = await puzzlesWithPlaysBetween(services, player.playerId, game, dates);
  return { launched: true, game, today: player.today, month, puzzles, months };
}

/** The month's dates from the game's first puzzle to the player's today: never the days published ahead. */
function datesShownIn(month: CalendarMonth, firstPuzzleDate: CalendarDate, today: CalendarDate): DateRange {
  const from = firstDayOf(month) < firstPuzzleDate ? firstPuzzleDate : firstDayOf(month);
  const to = lastDayOf(month) > today ? today : lastDayOf(month);
  return { from, to };
}
