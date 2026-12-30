import type { LivesOutcome } from "../lives";

export { isMistakeFree, parseLivesOutcome as parseOutcome } from "../lives";
export { outcomeOf } from "./progress";

/** A summary of a play so far: the solve, wrong strikes in the current attempt and restarts. Stored as JSON in `plays.outcome`. */
export type SumStrikeOutcome = LivesOutcome;

/** Sum Strike only finishes when solved: running out of lives means a restart, not the end. */
export function isFinished(outcome: SumStrikeOutcome): boolean {
  return outcome.solved;
}

/** A play counts toward the daily streak once it is solved. */
export function countsTowardStreak(outcome: SumStrikeOutcome): boolean {
  return outcome.solved;
}
