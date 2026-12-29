import { isSolved, LIVES, livesLeftAfter } from "./board";
import { boardOf, restartsIn, type SumStrikeProgress } from "./progress";
import type { SumStrikePuzzle } from "./puzzle";

/** A summary of a play so far. Stored as JSON in `plays.outcome`. */
export interface SumStrikeOutcome {
  solved: boolean;
  /** Wrong strikes in the current attempt, since the last restart. */
  mistakes: number;
  restarts: number;
}

export function outcomeOf(puzzle: SumStrikePuzzle, progress: SumStrikeProgress): SumStrikeOutcome {
  const board = boardOf(puzzle, progress);
  return { solved: isSolved(board), mistakes: board.mistakes, restarts: restartsIn(progress) };
}

/** Lives left in the current attempt, or in the solving attempt once solved. */
export function livesLeftIn(outcome: Pick<SumStrikeOutcome, "mistakes">): number {
  return livesLeftAfter(outcome.mistakes);
}

/** No mistake at all: none in the current attempt, and no restart after losing every life in an earlier one. */
export function isMistakeFree(outcome: SumStrikeOutcome): boolean {
  return outcome.mistakes === 0 && outcome.restarts === 0;
}

/** The lives as hearts, left then lost, such as "❤️❤️🤍". */
export function heartsFor(livesLeft: number): string {
  return "❤️".repeat(livesLeft) + "🤍".repeat(LIVES - livesLeft);
}

/** Strikeout only finishes when solved: running out of lives means a restart, not the end. */
export function isFinished(outcome: SumStrikeOutcome): boolean {
  return outcome.solved;
}

/** A play counts toward the daily streak once it is solved. */
export function countsTowardStreak(outcome: SumStrikeOutcome): boolean {
  return outcome.solved;
}

/** An outcome stored earlier, if it has the shape of a Strikeout outcome. */
export function parseOutcome(stored: unknown): SumStrikeOutcome | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const { solved, mistakes, restarts } = stored as Record<string, unknown>;
  if (typeof solved !== "boolean" || !isCount(mistakes, LIVES) || !isCount(restarts)) return undefined;
  return { solved, mistakes, restarts };
}

function isCount(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}
