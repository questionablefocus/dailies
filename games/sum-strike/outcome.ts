import { type LivesOutcome, parseLivesOutcome } from "../lives";
import { livesOutcomeOf, type SumStrikeProgress } from "./progress";
import type { SumStrikePuzzle } from "./puzzle";

export { isMistakeFree } from "../lives";

/** A summary of a play so far: the solve, wrong strikes in the current attempt and restarts. Stored as JSON in `plays.outcome`. */
export type SumStrikeOutcome = LivesOutcome;

export function outcomeOf(puzzle: SumStrikePuzzle, progress: SumStrikeProgress): SumStrikeOutcome {
  return livesOutcomeOf(puzzle, progress);
}

/** Sum Strike only finishes when solved: running out of lives means a restart, not the end. */
export function isFinished(outcome: SumStrikeOutcome): boolean {
  return outcome.solved;
}

/** A play counts toward the daily streak once it is solved. */
export function countsTowardStreak(outcome: SumStrikeOutcome): boolean {
  return outcome.solved;
}

/** An outcome stored earlier, if it has the shape of a Sum Strike outcome. */
export function parseOutcome(stored: unknown): SumStrikeOutcome | undefined {
  return parseLivesOutcome(stored);
}
