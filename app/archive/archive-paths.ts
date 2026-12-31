import type { GameSlug } from "../../games/catalog";
import type { CalendarMonth } from "../../server/shared/calendar-month";

/** A game's archive: the month of the player's today. */
export function gameArchivePath(game: GameSlug): string {
  return `/archive/${game}`;
}

/** A game's archive for a month. */
export function archiveMonthPath(game: GameSlug, month: CalendarMonth): string {
  return `${gameArchivePath(game)}/${month}`;
}
