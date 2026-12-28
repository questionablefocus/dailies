import type { GameSlug } from "../../games/catalog";
import type { PlaySummary } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { anagramStats } from "./anagram-stats";
import { wordGuessStats } from "./word-guess-stats";

/** One game's stats, worked out from its plays' outcomes. */
export interface GameStats {
  /** True once a play has done enough to count toward the streak, whichever day it was played. */
  isCompleted(play: PlaySummary): boolean;
  /** Game-specific stats over one player's plays of this game. */
  playerStats(plays: readonly PlaySummary[], today: CalendarDate): Record<string, unknown>;
  /** Game-specific aggregates over every player's play of one puzzle. */
  puzzleStats(plays: readonly PlaySummary[]): Record<string, unknown>;
}

const gameStats: Record<GameSlug, GameStats> = {
  "word-guess": wordGuessStats,
  anagram: anagramStats,
};

export function statsFor(game: GameSlug): GameStats {
  return gameStats[game];
}
