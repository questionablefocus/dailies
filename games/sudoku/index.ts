import { type GameRules, progressIfValid } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type SudokuOutcome } from "./outcome";
import { extendsProgress, hasStarted, replayProgress, startProgress, type SudokuProgress } from "./progress";
import { parsePuzzle, type PublicSudokuPuzzle, repeatKeyOf, type SudokuPuzzle } from "./puzzle";

/** Each puzzle's public part, made once, so replays against either share the boards the move log remembers. */
const publicPuzzles = new WeakMap<SudokuPuzzle, PublicSudokuPuzzle>();

/**
 * What players get of a puzzle: the givens and difficulty, never the solution. The same object every time for a
 * puzzle, because the move log remembers boards by puzzle object: a save checks the sent log against it here, then
 * works out the outcome from the board that check left, rather than replaying the log a third time.
 */
function publicDefinition(puzzle: SudokuPuzzle): PublicSudokuPuzzle {
  let publicPuzzle = publicPuzzles.get(puzzle);
  if (!publicPuzzle) {
    publicPuzzle = { givens: puzzle.givens, difficulty: puzzle.difficulty };
    publicPuzzles.set(puzzle, publicPuzzle);
  }
  return publicPuzzle;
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
  validateProgress: (puzzle, snapshot) => progressIfValid(replayProgress(publicDefinition(puzzle), snapshot)),
  parseStoredProgress: (puzzle, stored) => progressIfValid(replayProgress(puzzle, stored)),
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak,
};
