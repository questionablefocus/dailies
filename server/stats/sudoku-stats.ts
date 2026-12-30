import { type Difficulty, DIFFICULTIES } from "../../games/sudoku/puzzle";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { percentage } from "./numbers";

export interface SudokuPlayerStats {
  solved: number;
  /** Whole percentage of started puzzles that were solved: Sudoku only finishes when solved. */
  solveRate: number;
  /** The same, of the started puzzles of each difficulty (0 for a difficulty not played yet). */
  solveRateByDifficulty: Record<Difficulty, number>;
}

export interface SudokuPuzzleStats {
  /** Whole percentage of players who started the puzzle and solved it. */
  solveRate: number;
}

type SudokuPlay = PlaySummaryOf<"sudoku">;

/** Every stored play has started (a play is saved from the player's first move), so rates are of every play. */
export const sudokuStats: GameStats<"sudoku", SudokuPlayerStats, SudokuPuzzleStats> = {
  playerStats(plays) {
    return {
      solved: solvedCount(plays),
      solveRate: solveRateOf(plays),
      solveRateByDifficulty: Object.fromEntries(
        DIFFICULTIES.map((difficulty) => [
          difficulty,
          solveRateOf(plays.filter((play) => play.outcome.difficulty === difficulty)),
        ]),
      ) as Record<Difficulty, number>,
    };
  },

  puzzleStats(plays) {
    return { solveRate: solveRateOf(plays) };
  },
};

function solvedCount(plays: readonly SudokuPlay[]): number {
  return plays.filter((play) => play.outcome.solved).length;
}

function solveRateOf(plays: readonly SudokuPlay[]): number {
  return percentage(solvedCount(plays), plays.length);
}
