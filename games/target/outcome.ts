import type { TargetProgress } from "./progress";
import { NUMBER_COUNT, type PublicTargetPuzzle } from "./puzzle";
import { resultOf, workThrough } from "./steps";

/** A summary of a play. Stored as JSON in `plays.outcome`. */
export type TargetOutcome = {
  /** Copied from the puzzle, so Stats can judge "On par" without reading the Puzzle Catalog. */
  par: number;
} & (
  | {
      solved: true;
      /** Starting numbers in the result that made the target. */
      numbersUsed: number;
    }
  | { solved: false; numbersUsed: null }
);

/**
 * Solved once the progress has the try that made the target. Progress must follow the rules (see `readProgress`):
 * steps that don't make the target throw, since then something has gone wrong.
 */
export function outcomeOf(puzzle: PublicTargetPuzzle, progress: TargetProgress): TargetOutcome {
  const made = workThrough(puzzle, progress.steps).steps.at(-1)?.made;
  if (made === undefined) return { solved: false, numbersUsed: null, par: puzzle.par };
  if (!resultOf(puzzle, made).reachedTarget) throw new Error("Target progress has steps that don't make the target");
  return { solved: true, numbersUsed: made.numbersUsed, par: puzzle.par };
}

/** A Target play is finished only once it is solved: there is no giving up. */
export function isFinished(outcome: Pick<TargetOutcome, "solved">): boolean {
  return outcome.solved;
}

/** A Target play counts toward the daily streak once it is solved, like Strikeout. */
export function countsTowardStreak(outcome: TargetOutcome): boolean {
  return outcome.solved;
}

/** Solving with par numbers (the fewest possible) earns "On par". */
export function isOnPar(outcome: TargetOutcome): boolean {
  return outcome.solved && outcome.numbersUsed <= outcome.par;
}

/**
 * An outcome stored earlier, if it has the shape of a Target outcome. Only `solved`, `numbersUsed` and `par` are read,
 * so outcomes stored before banking was removed (which also have `tries`, `revealed` and `closestAway`) still read.
 */
export function parseOutcome(stored: unknown): TargetOutcome | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const { solved, numbersUsed, par } = stored as Record<string, unknown>;
  if (!isWholeNumberFrom(par, 1, NUMBER_COUNT)) return undefined;
  if (solved === true && isWholeNumberFrom(numbersUsed, 1, NUMBER_COUNT)) return { solved, numbersUsed, par };
  if (solved === false && numbersUsed === null) return { solved, numbersUsed, par };
  return undefined;
}

function isWholeNumberFrom(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}
