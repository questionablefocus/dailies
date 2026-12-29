import type { GameSlug, OutcomeOf } from "../../games/catalog";
import type { PlaySummaryOf } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { type AnagramPlayerStats, type AnagramPuzzleStats, anagramStats } from "./anagram-stats";
import { type WordGuessPlayerStats, type WordGuessPuzzleStats, wordGuessStats } from "./word-guess-stats";

/** A play as one game's stats see it: its outcome typed for that game. */
export type StatsPlay<Outcome> = Omit<PlaySummaryOf<GameSlug>, "game" | "outcome"> & { outcome: Outcome };

/** One game's stats, worked out from its plays' outcomes. */
export interface GameStats<Outcome, PlayerStats, PuzzleStats> {
  /** Game-specific stats over one player's plays of this game. */
  playerStats(plays: readonly StatsPlay<Outcome>[], today: CalendarDate): PlayerStats;
  /** Game-specific aggregates over every player's play of one puzzle. */
  puzzleStats(plays: readonly StatsPlay<Outcome>[]): PuzzleStats;
}

interface StatsByGame {
  "word-guess": { player: WordGuessPlayerStats; puzzle: WordGuessPuzzleStats };
  anagram: { player: AnagramPlayerStats; puzzle: AnagramPuzzleStats };
}

export type GamePlayerStats<G extends GameSlug> = StatsByGame[G]["player"];
export type GamePuzzleStats<G extends GameSlug> = StatsByGame[G]["puzzle"];

const gameStats: { [G in GameSlug]: GameStats<OutcomeOf<G>, GamePlayerStats<G>, GamePuzzleStats<G>> } = {
  "word-guess": wordGuessStats,
  anagram: anagramStats,
};

export function statsFor<G extends GameSlug>(game: G): GameStats<OutcomeOf<G>, GamePlayerStats<G>, GamePuzzleStats<G>> {
  return gameStats[game];
}
