import { type GameRules, progressIfValid } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type SumStrikeOutcome } from "./outcome";
import { extendsProgress, hasStarted, replayProgress, startProgress, type SumStrikeProgress } from "./progress";
import { parsePuzzle, repeatKeyOf, type SumStrikePuzzle } from "./puzzle";

/**
 * Sum Strike's rules. A puzzle carries its solution, so new and saved progress are both replayed against the puzzle
 * alone. Moves are made in order, so progress from two places isn't merged. A play finishes, and counts toward the
 * streak, only once it's solved.
 */
export const sumStrikeRules: GameRules<SumStrikePuzzle, SumStrikeProgress, SumStrikeOutcome> = {
  game: "sum-strike",
  parsePuzzle,
  repeatKeyOf,
  /** The solution is sent to the browser, so strikes are checked there (a wrong one is a mistake) and play works offline. */
  publicDefinition: (puzzle) => puzzle,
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
