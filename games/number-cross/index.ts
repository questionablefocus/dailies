import { type GameRules, progressIfValid } from "../game-rules";
import { countsTowardStreak, isFinished, type NumberCrossOutcome, outcomeOf, parseOutcome } from "./outcome";
import { extendsProgress, hasStarted, type NumberCrossProgress, replayProgress, startProgress } from "./progress";
import { type NumberCrossPuzzle, parsePuzzle, repeatKeyOf } from "./puzzle";

/**
 * Number Cross's rules. A puzzle's grid holds its solution, so new and saved progress are both replayed against the
 * puzzle alone. Moves are made in order, so progress from two places isn't merged. A play finishes, and counts toward
 * the streak, only once it's solved.
 */
export const numberCrossRules: GameRules<NumberCrossPuzzle, NumberCrossProgress, NumberCrossOutcome> = {
  game: "number-cross",
  parsePuzzle,
  repeatKeyOf,
  /**
   * The whole puzzle goes to the browser: the rules refuse a wrong number at once, offline too, so they need the
   * solution, and hiding it would protect nothing, since the givens and the bank determine it.
   */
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
