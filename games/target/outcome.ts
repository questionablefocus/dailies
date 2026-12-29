import type { TargetProgress } from "./progress";
import type { TargetPuzzle } from "./puzzle";
import { playTry, type TryResult } from "./steps";

/** A summary of a play so far. Stored as JSON in `plays.outcome`. */
export interface TargetOutcome {
  solved: boolean;
  revealed: boolean;
  /** Recorded tries: banked ones plus the one that made the target. */
  tries: number;
  /** Starting numbers in the result that made the target; null until solved. */
  numbersUsed: number | null;
  /** Copied from the puzzle, so Stats can judge "On par" without reading the Puzzle Catalog. */
  par: number;
  /** How far the closest try is from the target (0 once solved); null before the first try. */
  closestAway: number | null;
}

/**
 * Works out the outcome from the last try alone: every banked try is closer than the one before, and a solve ends the
 * tries, so the last try is the closest. Progress must follow the rules (see `validateProgress`).
 */
export function outcomeOf(puzzle: TargetPuzzle, progress: TargetProgress): TargetOutcome {
  const lastTry = progress.tries.at(-1);
  const last = lastTry && resultOfRecordedTry(puzzle, lastTry);
  return {
    solved: last?.reachedTarget ?? false,
    revealed: progress.revealed,
    tries: progress.tries.length,
    numbersUsed: last?.reachedTarget ? last.numbersUsed : null,
    par: puzzle.par,
    closestAway: last ? Math.abs(last.value - puzzle.target) : null,
  };
}

function resultOfRecordedTry(puzzle: TargetPuzzle, steps: TargetProgress["tries"][number]): TryResult {
  const played = playTry(puzzle, steps);
  if (!played.accepted) throw new Error(`A recorded Target try breaks the rules (${played.reason})`);
  return played.result;
}

/** A Target play is finished once it is solved or revealed. */
export function isFinished(outcome: Pick<TargetOutcome, "solved" | "revealed">): boolean {
  return outcome.solved || outcome.revealed;
}

/** A Target play counts toward the daily streak once it is finished, whether solved or revealed. */
export function countsTowardStreak(outcome: TargetOutcome): boolean {
  return isFinished(outcome);
}

/** Solving with par numbers (the fewest possible) earns "On par". */
export function isOnPar(outcome: TargetOutcome): boolean {
  return outcome.solved && outcome.numbersUsed !== null && outcome.numbersUsed <= outcome.par;
}
