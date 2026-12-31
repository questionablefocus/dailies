import { gameBySlug, type GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../shared/calendar-date";

/** Whether the game's first puzzle has come out by the player's today, so its archive has anything in it. */
export function hasLaunched(game: GameSlug, today: CalendarDate): boolean {
  return gameBySlug[game].firstPuzzleDate <= today;
}
