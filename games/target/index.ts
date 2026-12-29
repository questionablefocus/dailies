import { type GameRules, progressIfValid } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type TargetOutcome } from "./outcome";
import { extendsProgress, hasStarted, replayProgress, startProgress, type TargetProgress } from "./progress";
import { parsePuzzle, repeatKeyOf, type TargetPuzzle } from "./puzzle";

/**
 * Target's rules. A puzzle carries everything its tries are checked against, so new and saved progress are both
 * replayed against the puzzle alone. Tries are made in order, so progress from two places isn't merged. A play is
 * finished once solved, and counts toward the streak then. Players can no longer reveal a solution: new progress with
 * a reveal is refused, but plays revealed before then still read back, finished and unsolved, counting as they did.
 */
export const targetRules: GameRules<TargetPuzzle, TargetProgress, TargetOutcome> = {
  game: "target",
  parsePuzzle,
  repeatKeyOf,
  startProgress,
  hasStarted,
  validateProgress: (puzzle, snapshot, saved) =>
    progressIfValid(replayProgress(puzzle, snapshot, saved?.revealed ? "read" : "refused")),
  parseStoredProgress: (puzzle, stored) => progressIfValid(replayProgress(puzzle, stored, "read")),
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak,
};
