import { type Difficulty, DIFFICULTIES } from "../../games/sudoku/puzzle";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { percentage } from "./numbers";
import { countIn } from "./puzzle-tally";

export interface SudokuPlayerStats {
  solved: number;
  /** Whole percentage of started puzzles that were solved: Sudoku only finishes when solved. */
  solveRate: number;
  /** The same, of the started puzzles of each difficulty; null for a difficulty not played yet. */
  solveRateByDifficulty: Record<Difficulty, number | null>;
}

export interface SudokuPuzzleStats {
  /** Whole percentage of players who started the puzzle and solved it. */
  solveRate: number;
}

type SudokuPlay = PlaySummaryOf<"sudoku">;

/** Every stored play has started (a play is saved from the player's first move), so rates are of every play. */
export const sudokuStats: GameStats<"sudoku", SudokuPlayerStats, SudokuPuzzleStats, "solved"> = {
  playerStats(plays) {
    return {
      solved: solvedCount(plays),
      solveRate: solveRateOf(plays),
      solveRateByDifficulty: Object.fromEntries(
        DIFFICULTIES.map((difficulty) => {
          const ofDifficulty = plays.filter((play) => play.outcome.difficulty === difficulty);
          return [difficulty, ofDifficulty.length === 0 ? null : solveRateOf(ofDifficulty)];
        }),
      ) as Record<Difficulty, number | null>,
    };
  },

  countPlay(outcome, count) {
    if (outcome.solved) count("solved", 1);
  },

  puzzleStats(tally) {
    return { solveRate: percentage(countIn(tally, "solved"), countIn(tally, "players")) };
  },
};

function solvedCount(plays: readonly SudokuPlay[]): number {
  return plays.filter((play) => play.outcome.solved).length;
}

function solveRateOf(plays: readonly SudokuPlay[]): number {
  return percentage(solvedCount(plays), plays.length);
}
