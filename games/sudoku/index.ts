import { type GameRules, progressIfValid } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type SudokuOutcome } from "./outcome";
import { extendsProgress, hasStarted, replayProgress, startProgress, type SudokuProgress } from "./progress";
import { parsePuzzle, type PublicSudokuPuzzle, repeatKeyOf, type SudokuPuzzle } from "./puzzle";

/** What players get of a puzzle: the givens and difficulty, never the solution. */
function publicDefinition({ givens, difficulty }: SudokuPuzzle): PublicSudokuPuzzle {
  return { givens, difficulty };
}

/**
 * Sudoku's rules. Clashes and solving come from the grid alone, so the solution stays on the server (players get
 * `publicDefinition`) and new and saved progress are both replayed against the givens. Moves are made in order, so
 * progress from two places isn't merged. A play finishes, and counts toward the streak, only once it's solved.
 */
export const sudokuRules: GameRules<SudokuPuzzle, SudokuProgress, SudokuOutcome, void, PublicSudokuPuzzle> = {
  game: "sudoku",
  parsePuzzle,
  repeatKeyOf,
  publicDefinition,
  startProgress,
  hasStarted,
  validateProgress: (puzzle, snapshot) => progressIfValid(replayProgress(puzzle, snapshot)),
  parseStoredProgress: (puzzle, stored) => progressIfValid(replayProgress(puzzle, stored)),
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak,
};
