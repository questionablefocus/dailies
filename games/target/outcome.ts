import { isFinished, standingOf, type TargetProgress } from "./progress";
import type { TargetPuzzle } from "./puzzle";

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
  /** The value nearest the target among recorded tries (the target once solved); null before the first try. */
  closest: number | null;
}

export function outcomeOf(puzzle: TargetPuzzle, progress: TargetProgress): TargetOutcome {
  const standing = standingOf(puzzle, progress);
  return {
    solved: standing.solved,
    revealed: standing.revealed,
    tries: progress.tries.length,
    numbersUsed: standing.solvingTry?.numbersUsed ?? null,
    par: puzzle.par,
    closest: standing.closest ?? null,
  };
}

/** A Target play counts toward the daily streak once it is finished, whether solved or revealed. */
export function countsTowardStreak(outcome: TargetOutcome): boolean {
  return isFinished(outcome);
}

export const ON_PAR_MILESTONE = { id: "on-par", name: "On par" } as const;

/** Solving with par numbers (the fewest possible) earns "On par". */
export function isOnPar(outcome: TargetOutcome): boolean {
  return outcome.solved && outcome.numbersUsed !== null && outcome.numbersUsed <= outcome.par;
}
