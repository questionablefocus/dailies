import { MAX_TRIES, type TargetProgress } from "./progress";
import { NUMBER_COUNT, type TargetPuzzle } from "./puzzle";
import { playTry, type TryResult } from "./steps";

interface OutcomeOfAnyPlay {
  /** Always false for new plays; true only for a play revealed before players could no longer reveal a solution. */
  revealed: boolean;
  /** Recorded tries: banked ones plus the one that made the target. */
  tries: number;
  /** Copied from the puzzle, so Stats can judge "On par" without reading the Puzzle Catalog. */
  par: number;
}

/** A summary of a play so far. Stored as JSON in `plays.outcome`. */
export type TargetOutcome =
  | (OutcomeOfAnyPlay & {
      solved: true;
      /** Starting numbers in the result that made the target. */
      numbersUsed: number;
      closestAway: 0;
    })
  | (OutcomeOfAnyPlay & {
      solved: false;
      numbersUsed: null;
      /** How far the closest banked try is from the target; null before the first try. */
      closestAway: number | null;
    });

/**
 * Works out the outcome from the last try alone: every banked try is closer than the one before, and a solve ends the
 * tries, so the last try is the closest. Progress must follow the rules (see `replayProgress`).
 */
export function outcomeOf(puzzle: TargetPuzzle, progress: TargetProgress): TargetOutcome {
  const lastTry = progress.tries.at(-1);
  const last = lastTry && resultOfRecordedTry(puzzle, lastTry);
  const play = { revealed: progress.revealed, tries: progress.tries.length, par: puzzle.par };
  if (last?.reachedTarget) return { ...play, solved: true, numbersUsed: last.numbersUsed, closestAway: 0 };
  return { ...play, solved: false, numbersUsed: null, closestAway: last ? Math.abs(last.value - puzzle.target) : null };
}

function resultOfRecordedTry(puzzle: TargetPuzzle, steps: TargetProgress["tries"][number]): TryResult {
  const played = playTry(puzzle, steps);
  if (!played.accepted) throw new Error(`A recorded Target try breaks the rules (${played.reason})`);
  return played.result;
}

/**
 * A Target play is finished once it is solved. A play revealed before Reveal was removed stays finished, unsolved.
 */
export function isFinished(outcome: Pick<TargetOutcome, "solved" | "revealed">): boolean {
  return outcome.solved || outcome.revealed;
}

/**
 * A Target play counts toward the daily streak once it is solved. A play revealed before Reveal was removed still
 * counts, as it did when it was played, so past streaks don't change.
 */
export function countsTowardStreak(outcome: TargetOutcome): boolean {
  return isFinished(outcome);
}

/** Solving with par numbers (the fewest possible) earns "On par". */
export function isOnPar(outcome: TargetOutcome): boolean {
  return outcome.solved && outcome.numbersUsed <= outcome.par;
}

/** An outcome stored earlier, if it has the shape of a Target outcome. */
export function parseOutcome(stored: unknown): TargetOutcome | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const { solved, revealed, tries, numbersUsed, par, closestAway } = stored as Record<string, unknown>;
  if (typeof revealed !== "boolean" || !isWholeNumberFrom(tries, 0, MAX_TRIES)) return undefined;
  if (!isWholeNumberFrom(par, 1, NUMBER_COUNT)) return undefined;
  const play = { revealed, tries, par };
  if (solved === true) {
    if (revealed || !isWholeNumberFrom(numbersUsed, 1, NUMBER_COUNT) || closestAway !== 0) return undefined;
    return { ...play, solved, numbersUsed, closestAway };
  }
  if (solved !== false || numbersUsed !== null) return undefined;
  if (closestAway !== null && !isWholeNumberFrom(closestAway, 1, Number.MAX_SAFE_INTEGER)) return undefined;
  return { ...play, solved, numbersUsed, closestAway };
}

function isWholeNumberFrom(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}
