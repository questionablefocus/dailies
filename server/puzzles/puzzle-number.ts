import { gameBySlug, type GameSlug } from "../../games/catalog";
import { type CalendarDate, daysBetween } from "../shared/calendar-date";

/** A puzzle's number: #1 on the game's first puzzle date, then one more each day. */
export function puzzleNumber(game: GameSlug, date: CalendarDate): number {
  const { firstPuzzleDate } = gameBySlug[game];
  return daysBetween(firstPuzzleDate, date) + 1;
}
