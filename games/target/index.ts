import type { GameRules } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type TargetOutcome } from "./outcome";
import { extendsProgress, hasStarted, readProgress, startProgress, type TargetProgress } from "./progress";
import { parsePuzzle, type PublicTargetPuzzle, publicDefinition, repeatKeyOf, type TargetPuzzle } from "./puzzle";

/**
 * Target's rules. Only a solve is saved: new and saved progress are both read with `readProgress`, which re-checks the
 * solving try against the puzzle alone and also reads progress saved before banking was removed. Two solves can't be
 * merged, so the first one saved stays. A play is finished, and counts toward the streak, once solved.
 */
export const targetRules: GameRules<TargetPuzzle, TargetProgress, TargetOutcome, void, PublicTargetPuzzle> = {
  game: "target",
  parsePuzzle,
  repeatKeyOf,
  publicDefinition,
  startProgress,
  hasStarted,
  validateProgress: (puzzle, snapshot) => readProgress(puzzle, snapshot),
  parseStoredProgress: readProgress,
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak,
};
