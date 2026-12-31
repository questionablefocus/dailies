import { type Difficulty, DIFFICULTIES } from "../../games/sudoku/puzzle";
import type { GameStats } from "./game-stats";
import { percentage, solveStats } from "./numbers";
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

/** Every stored play has started (a play is saved from the player's first move), so rates are of every play. */
export const sudokuStats: GameStats<"sudoku", SudokuPlayerStats, SudokuPuzzleStats, "solved"> = {
  playerStats(plays) {
    const { solved, solveRate } = solveStats(plays);
    return {
      solved: solved.length,
      solveRate,
      solveRateByDifficulty: Object.fromEntries(
        DIFFICULTIES.map((difficulty) => {
          const ofDifficulty = plays.filter((play) => play.outcome.difficulty === difficulty);
          return [difficulty, ofDifficulty.length === 0 ? null : solveStats(ofDifficulty).solveRate];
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
