import type { GameSlug } from "../../games/catalog";
import type { OutcomeOf } from "../../games/rules";
import type { PlaySummaryOf } from "../plays/plays";
import type { CalendarDate } from "../shared/calendar-date";
import { anagramStats } from "./anagram-stats";
import { numberCrossStats } from "./number-cross-stats";
import type { CountInto, PuzzleTally, TallyKeyEveryGameHas } from "./puzzle-tally";
import { sudokuStats } from "./sudoku-stats";
import { sumStrikeStats } from "./sum-strike-stats";
import { targetStats } from "./target-stats";
import { wordGuessStats } from "./word-guess-stats";

/** One game's stats, worked out from its plays' outcomes. `TallyKey` names the counts in its puzzles' tallies. */
export interface GameStats<G extends GameSlug, PlayerStats, PuzzleStats, TallyKey extends string = string> {
  /** Game-specific stats over one player's plays of this game. */
  playerStats(plays: readonly PlaySummaryOf<G>[], today: CalendarDate): PlayerStats;
  /** Counts what one play adds to its puzzle's tally, beyond the player and the completion every game counts. */
  countPlay(outcome: OutcomeOf<G>, count: CountInto<TallyKey>): void;
  /** Game-specific aggregates over every player's play of one puzzle, from its tally. */
  puzzleStats(tally: PuzzleTally<TallyKey | TallyKeyEveryGameHas>): PuzzleStats;
}

const statsByGame = {
  "word-guess": wordGuessStats,
  anagram: anagramStats,
  target: targetStats,
  "sum-strike": sumStrikeStats,
  sudoku: sudokuStats,
  "number-cross": numberCrossStats,
} satisfies { [G in GameSlug]: GameStats<G, unknown, unknown> };

export type GamePlayerStats<G extends GameSlug> = ReturnType<(typeof statsByGame)[G]["playerStats"]>;
export type GamePuzzleStats<G extends GameSlug> = ReturnType<(typeof statsByGame)[G]["puzzleStats"]>;

const gameStats: { [G in GameSlug]: GameStats<G, GamePlayerStats<G>, GamePuzzleStats<G>> } = statsByGame;

export function statsFor<G extends GameSlug>(game: G): GameStats<G, GamePlayerStats<G>, GamePuzzleStats<G>> {
  return gameStats[game];
}
