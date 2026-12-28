import type { GameSlug } from "../../games/catalog";
import type { PlaySummary } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { type AnagramPlayerStats, type AnagramPuzzleStats, anagramStats } from "./anagram-stats";
import { type WordGuessPlayerStats, type WordGuessPuzzleStats, wordGuessStats } from "./word-guess-stats";

/** One game's stats, worked out from its plays' outcomes. */
export interface GameStats<PlayerStats, PuzzleStats> {
  /** True once the player has made a move; a saved play with no moves isn't counted anywhere. */
  hasStarted(play: PlaySummary): boolean;
  /** True once a play has done enough to count toward the streak, whichever day it was played. */
  isCompleted(play: PlaySummary): boolean;
  /** Game-specific stats over one player's plays of this game. */
  playerStats(plays: readonly PlaySummary[], today: CalendarDate): PlayerStats;
  /** Game-specific aggregates over every player's play of one puzzle. */
  puzzleStats(plays: readonly PlaySummary[]): PuzzleStats;
}

interface StatsByGame {
  "word-guess": { player: WordGuessPlayerStats; puzzle: WordGuessPuzzleStats };
  anagram: { player: AnagramPlayerStats; puzzle: AnagramPuzzleStats };
}

export type GamePlayerStats<G extends GameSlug> = StatsByGame[G]["player"];
export type GamePuzzleStats<G extends GameSlug> = StatsByGame[G]["puzzle"];

const gameStats: { [G in GameSlug]: GameStats<GamePlayerStats<G>, GamePuzzleStats<G>> } = {
  "word-guess": wordGuessStats,
  anagram: anagramStats,
};

export function statsFor<G extends GameSlug>(game: G): GameStats<GamePlayerStats<G>, GamePuzzleStats<G>> {
  return gameStats[game];
}
