import type { GameRules } from "../game-rules";
import { countsTowardStreak, isFinished, outcomeOf, parseOutcome, type TargetOutcome } from "./outcome";
import {
  extendsProgress,
  hasStarted,
  parseProgress,
  readProgress,
  startProgress,
  type TargetProgress,
} from "./progress";
import { parsePuzzle, type PublicTargetPuzzle, publicDefinition, repeatKeyOf, type TargetPuzzle } from "./puzzle";

/**
 * Target's rules. A play is saved when the player makes their first step and again when they solve it; the try in
 * progress isn't saved. New saves are checked with `parseProgress`, while `parseStoredProgress` uses `readProgress` so
 * rows saved before banking was removed stay readable. Two solves can't be merged, so the first one saved stays. A play
 * is finished, and counts toward the streak, once solved.
 */
export const targetRules: GameRules<TargetPuzzle, TargetProgress, TargetOutcome, void, PublicTargetPuzzle> = {
  game: "target",
  parsePuzzle,
  repeatKeyOf,
  publicDefinition,
  startProgress,
  hasStarted,
  validateProgress: parseProgress,
  parseStoredProgress: readProgress,
  extendsProgress,
  outcomeOf,
  parseOutcome,
  isFinished,
  countsTowardStreak,
};
