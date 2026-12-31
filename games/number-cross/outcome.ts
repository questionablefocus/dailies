import { type LivesOutcome, parseLivesOutcome } from "../lives";
import { isRecord } from "../parse";
import { outcomeOf as livesOutcomeOf, type NumberCrossProgress } from "./progress";
import { type NumberCrossPuzzle, type Size, SIZES } from "./puzzle";

export { isMistakeFree } from "../lives";

/** A summary of a play so far: the solve, wrong numbers in the current attempt, restarts and the puzzle's size. Stored as JSON in `plays.outcome`. */
export interface NumberCrossOutcome extends LivesOutcome {
  /** The puzzle's size, so Stats can count by size without reading the Puzzle Catalog. */
  size: Size;
}

export function outcomeOf(puzzle: NumberCrossPuzzle, progress: NumberCrossProgress): NumberCrossOutcome {
  return { ...livesOutcomeOf(puzzle, progress), size: puzzle.size };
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
  if (!isRecord(stored)) return undefined;
  const lives = parseLivesOutcome(stored);
  if (!lives) return undefined;
  const size = SIZES.find((known) => known === stored.size);
  if (size === undefined) return undefined;
  return { ...lives, size };
}
