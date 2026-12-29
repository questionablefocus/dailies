import { type GameRules, progressIfValid } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type TargetOutcome } from "./outcome";
import { extendsProgress, hasStarted, replayProgress, startProgress, type TargetProgress } from "./progress";
import { parsePuzzle, type PublicTargetPuzzle, publicDefinition, repeatKeyOf, type TargetPuzzle } from "./puzzle";

/**
 * Target's rules. A puzzle carries everything its tries are checked against, so new and saved progress are both
 * replayed against the puzzle alone. Tries are made in order, so progress from two places isn't merged. A play is
 * finished only once solved, and counts toward the streak then.
 */
export const targetRules: GameRules<TargetPuzzle, TargetProgress, TargetOutcome, void, PublicTargetPuzzle> = {
  game: "target",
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
