import type { GameRules } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type TargetOutcome } from "./outcome";
import { extendsProgress, hasStarted, readProgress, startProgress, type TargetProgress } from "./progress";
import { parsePuzzle, type PublicTargetPuzzle, publicDefinition, repeatKeyOf, type TargetPuzzle } from "./puzzle";

/**
 * Target's rules. A play is saved when the player makes their first step and again when they solve it; the try in
 * progress isn't saved. New and saved progress are both read with `readProgress`, which re-checks a solve against the
 * puzzle alone and also reads progress saved before banking was removed. Two solves can't be merged, so the first one
 * saved stays. A play is finished, and counts toward the streak, once solved.
 */
export const targetRules: GameRules<TargetPuzzle, TargetProgress, TargetOutcome, void, PublicTargetPuzzle> = {
  game: "target",
  parsePuzzle,
  repeatKeyOf,
  publicDefinition,
  startProgress,
  hasStarted,
  validateProgress: readProgress,
  parseStoredProgress: readProgress,
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak,
};
