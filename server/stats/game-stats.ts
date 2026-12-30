import type { GameSlug } from "../../games/catalog";
import type { PlaySummaryOf } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { anagramStats } from "./anagram-stats";
import { sudokuStats } from "./sudoku-stats";
import { sumStrikeStats } from "./sum-strike-stats";
import { targetStats } from "./target-stats";
import { wordGuessStats } from "./word-guess-stats";

/** One game's stats, worked out from its plays' outcomes. */
export interface GameStats<G extends GameSlug, PlayerStats, PuzzleStats> {
  /** Game-specific stats over one player's plays of this game. */
  playerStats(plays: readonly PlaySummaryOf<G>[], today: CalendarDate): PlayerStats;
  /** Game-specific aggregates over every player's play of one puzzle. */
  puzzleStats(plays: readonly PlaySummaryOf<G>[]): PuzzleStats;
}

const statsByGame = {
  "word-guess": wordGuessStats,
  anagram: anagramStats,
  target: targetStats,
  "sum-strike": sumStrikeStats,
  sudoku: sudokuStats,
} satisfies { [G in GameSlug]: GameStats<G, unknown, unknown> };

export type GamePlayerStats<G extends GameSlug> = ReturnType<(typeof statsByGame)[G]["playerStats"]>;
export type GamePuzzleStats<G extends GameSlug> = ReturnType<(typeof statsByGame)[G]["puzzleStats"]>;

const gameStats: { [G in GameSlug]: GameStats<G, GamePlayerStats<G>, GamePuzzleStats<G>> } = statsByGame;

export function statsFor<G extends GameSlug>(game: G): GameStats<G, GamePlayerStats<G>, GamePuzzleStats<G>> {
  return gameStats[game];
}
