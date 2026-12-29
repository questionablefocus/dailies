import type { GameSlug } from "../../games/catalog";
import type { CalendarDate } from "../../server/shared/calendar-date";
import type { PuzzleStats } from "../../server/stats/stats";

/**
 * Everyone's stats for a puzzle, from `GET /api/v1/games/:game/puzzles/:date/stats`. The server always counts the
 * asking player's own latest play. Skips the browser's copy of an earlier answer, which may predate the player's last
 * save. Throws when the stats can't be loaded.
 */
export async function fetchPuzzleStats(game: GameSlug, date: CalendarDate): Promise<PuzzleStats> {
  const response = await fetch(`/api/v1/games/${game}/puzzles/${date}/stats`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Puzzle stats answered ${response.status}`);
  const { stats } = (await response.json()) as { stats: PuzzleStats };
  return stats;
}
