import type { GameSlug } from "../../games/catalog";
import type { PuzzleStatsAnswerOf } from "../../server/api/stats";
import type { CalendarDate } from "../../server/shared/calendar-date";

/**
 * Everyone's stats for a puzzle and the player's own outcome, from `GET /api/v1/games/:game/puzzles/:date/stats`.
 * Skips the browser's copy of an earlier answer, which may predate the player's last save. Throws when the stats
 * can't be loaded.
 */
export async function fetchPuzzleStats<G extends GameSlug>(
  game: G,
  date: CalendarDate,
): Promise<PuzzleStatsAnswerOf<G>> {
  const response = await fetch(`/api/v1/games/${game}/puzzles/${date}/stats`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Puzzle stats answered ${response.status}`);
  // The API answers for the game in the URL.
  return (await response.json()) as PuzzleStatsAnswerOf<G>;
}
