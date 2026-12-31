import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { PlayerContext } from "../players/player-identity";
import { type PuzzleWithPlay, puzzlesWithPlays } from "../puzzles-with-plays";
import type { Services } from "../services";
import type { CalendarDate, DateRange } from "../shared/calendar-date";
import { type CalendarMonth, firstDayOf, lastDayOf, monthOf, monthsBetween } from "../shared/calendar-month";

/** One game's archive for one month: its puzzles up to the player's today and the player's plays of them. */
export interface ArchiveMonth {
  game: GameSlug;
  /** The player's today. */
  today: CalendarDate;
  /** The month shown, or null when the game's first puzzle is after the player's today. */
  month: CalendarMonth | null;
  /** The month's published puzzles, up to the player's today, newest first. */
  puzzles: PuzzleWithPlay<GameSlug>[];
  /** Every month the game has had puzzles in by the player's today, oldest first. */
  months: CalendarMonth[];
}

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
  const months = player.today < firstPuzzleDate ? [] : monthsBetween(monthOf(firstPuzzleDate), monthOf(player.today));
  if (requestedMonth !== undefined && !months.includes(requestedMonth)) return undefined;
  const month = requestedMonth ?? months.at(-1);
  if (month === undefined) return { game, today: player.today, month: null, puzzles: [], months };

  const dates = datesShownIn(month, firstPuzzleDate, player.today);
  const [published, plays] = await Promise.all([
    services.puzzles.listPublished(game, dates.from, dates.to),
    services.plays.listBetween(player.playerId, game, dates),
  ]);
  return { game, today: player.today, month, puzzles: puzzlesWithPlays(published, plays), months };
}

/** The month's dates from the game's first puzzle to the player's today: never the days published ahead. */
function datesShownIn(month: CalendarMonth, firstPuzzleDate: CalendarDate, today: CalendarDate): DateRange {
  const from = firstDayOf(month) < firstPuzzleDate ? firstPuzzleDate : firstDayOf(month);
  const to = lastDayOf(month) > today ? today : lastDayOf(month);
  return { from, to };
}
