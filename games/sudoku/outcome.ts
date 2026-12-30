import { isSolved } from "./board";
import { boardOf, type SudokuProgress } from "./progress";
import { type Difficulty, isDifficulty, type PublicSudokuPuzzle } from "./puzzle";

/** A summary of a play so far. Stored as JSON in `plays.outcome`. */
export interface SudokuOutcome {
  solved: boolean;
  /** Copied from the puzzle, so stats per difficulty don't need the Puzzle Catalog. */
  difficulty: Difficulty;
}

export function outcomeOf(puzzle: PublicSudokuPuzzle, progress: SudokuProgress): SudokuOutcome {
  return { solved: isSolved(boardOf(puzzle, progress)), difficulty: puzzle.difficulty };
}

/** Free play only finishes when solved: there are no lives to run out of. */
export function isFinished(outcome: SudokuOutcome): boolean {
  return outcome.solved;
}

/** A play counts toward the daily streak once it is solved. */
export function countsTowardStreak(outcome: SudokuOutcome): boolean {
  return outcome.solved;
}

/** An outcome stored earlier, if it has the shape of a Sudoku outcome. */
export function parseOutcome(stored: unknown): SudokuOutcome | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const { solved, difficulty } = stored as Record<string, unknown>;
  if (typeof solved !== "boolean" || !isDifficulty(difficulty)) return undefined;
  return { solved, difficulty };
}
