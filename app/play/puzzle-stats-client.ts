import type { GameSlug } from "../../games/catalog";
import type { PuzzleStatsAnswerOf } from "../../server/api/stats";
import type { CalendarDate } from "../../server/shared/calendar-date";
import { retryAfterMs } from "./retry-after";

/** The stats, or how long to wait before asking again when the server says there have been too many asks. */
export type PuzzleStatsReply<G extends GameSlug> = { answer: PuzzleStatsAnswerOf<G> } | { askAgainAfterMs: number };

/** How long to wait after a 429 that doesn't say. */
const DEFAULT_ASK_AGAIN_AFTER_MS = 10_000;

/**
 * Everyone's stats for a puzzle and the player's own outcome, from `GET /api/v1/games/:game/puzzles/:date/stats`.
 * Skips the browser's copy of an earlier answer, which may predate the player's last save. Throws when the stats
 * can't be loaded.
 */
export async function fetchPuzzleStats<G extends GameSlug>(
  game: G,
  date: CalendarDate,
  signal?: AbortSignal,
): Promise<PuzzleStatsReply<G>> {
  const response = await fetch(`/api/v1/games/${game}/puzzles/${date}/stats`, { cache: "no-cache", signal });
  if (response.status === 429) {
    return { askAgainAfterMs: retryAfterMs(response.headers) ?? DEFAULT_ASK_AGAIN_AFTER_MS };
  }
  if (!response.ok) throw new Error(`Puzzle stats answered ${response.status}`);
  // The API answers for the game in the URL.
  return { answer: (await response.json()) as PuzzleStatsAnswerOf<G> };
}
