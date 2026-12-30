import { isSolved, LIVES } from "./board";
import { boardOf, type NumberCrossProgress, restartsIn } from "./progress";
import { type NumberCrossPuzzle, type Size, SIZES } from "./puzzle";

/** A summary of a play so far. Stored as JSON in `plays.outcome`. */
export interface NumberCrossOutcome {
  solved: boolean;
  /** Wrong numbers in the current attempt, since the last restart. */
  mistakes: number;
  restarts: number;
  /** The puzzle's size, so Stats can count by size without reading the Puzzle Catalog. */
  size: Size;
}

export function outcomeOf(puzzle: NumberCrossPuzzle, progress: NumberCrossProgress): NumberCrossOutcome {
  const board = boardOf(puzzle, progress);
  return { solved: isSolved(board), mistakes: board.mistakes, restarts: restartsIn(progress), size: puzzle.size };
}

/** No mistake at all: none in the current attempt, and no restart after losing every life in an earlier one. */
export function isMistakeFree(outcome: NumberCrossOutcome): boolean {
  return outcome.mistakes === 0 && outcome.restarts === 0;
}

/** Number Cross only finishes when solved: running out of lives means a restart, not the end. */
export function isFinished(outcome: NumberCrossOutcome): boolean {
  return outcome.solved;
}

/** A play counts toward the daily streak once it is solved. */
export function countsTowardStreak(outcome: NumberCrossOutcome): boolean {
  return outcome.solved;
}

/** An outcome stored earlier, if it has the shape of a Number Cross outcome. */
export function parseOutcome(stored: unknown): NumberCrossOutcome | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const { solved, mistakes, restarts, size } = stored as Record<string, unknown>;
  if (typeof solved !== "boolean" || !isCount(mistakes, LIVES) || !isCount(restarts)) return undefined;
  if (!SIZES.includes(size as Size)) return undefined;
  return { solved, mistakes, restarts, size: size as Size };
}

function isCount(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}
