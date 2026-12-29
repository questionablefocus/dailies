import { isFinished, outcomeOf } from "./outcome";
import type { TargetPuzzle } from "./puzzle";
import { isStepList, normaliseStep, playTry, sameStep, type Step, type TryRefusal, type TryResult } from "./steps";

/**
 * A player's progress on one puzzle. Stored as JSON in `plays.progress`. Append-only: tries only grow, `revealed` only
 * goes from false to true, and nothing is added after a solve or a reveal.
 */
export interface TargetProgress {
  /** Every recorded try, in order: banked tries closer each time, then possibly one that made the target. */
  tries: Step[][];
  /** True once the player gave up and revealed a solution. */
  revealed: boolean;
}

/** At most 50 tries: once 49 are banked, only a try that makes the target is recorded. */
export const MAX_TRIES = 50;

export function startProgress(): TargetProgress {
  return { tries: [], revealed: false };
}

/** A play has started once a try is recorded or a solution revealed; until then there is nothing to save. */
export function hasStarted(progress: TargetProgress): boolean {
  return progress.tries.length > 0 || progress.revealed;
}

export type SubmitTryRefusal =
  | TryRefusal
  /** The puzzle was already solved or revealed. */
  | { reason: "finished" }
  /** A banked try must be strictly closer to the target than the closest so far. */
  | { reason: "not_closer" }
  /** Every try but the last has been banked; only a try that makes the target is left. */
  | { reason: "too_many_tries" };

export type SubmitTryResult =
  | { accepted: true; progress: TargetProgress; result: TryResult }
  | ({ accepted: false } & SubmitTryRefusal);

/**
 * Records a try: one that makes the target solves the puzzle, and any other is banked as the closest so far, which
 * it must be.
 */
export function submitTry(puzzle: TargetPuzzle, progress: TargetProgress, steps: readonly Step[]): SubmitTryResult {
  const outcome = outcomeOf(puzzle, progress);
  if (isFinished(outcome)) return { accepted: false, reason: "finished" };

  const played = playTry(puzzle, steps);
  if (!played.accepted) return played;
  if (!played.result.reachedTarget) {
    if (progress.tries.length >= MAX_TRIES - 1) return { accepted: false, reason: "too_many_tries" };
    const away = Math.abs(played.result.value - puzzle.target);
    if (outcome.closestAway !== null && away >= outcome.closestAway) return { accepted: false, reason: "not_closer" };
  }
  const tries = [...progress.tries, steps.map(normaliseStep)];
  return { accepted: true, progress: { ...progress, tries }, result: played.result };
}

export type RevealResult = { accepted: true; progress: TargetProgress } | { accepted: false; reason: "finished" };

/** Gives up: shows the puzzle's solution and finishes the puzzle unsolved. */
export function revealSolution(puzzle: TargetPuzzle, progress: TargetProgress): RevealResult {
  if (isFinished(outcomeOf(puzzle, progress))) return { accepted: false, reason: "finished" };
  return { accepted: true, progress: { ...progress, revealed: true } };
}

export type ProgressValidation =
  | { valid: true; progress: TargetProgress }
  | { valid: false; reason: "malformed" }
  | ({ valid: false; tryIndex: number } & SubmitTryRefusal)
  | { valid: false; reason: "revealed_after_solve" };

/**
 * Re-checks a progress snapshot sent by a client (for example before saving it on the server) by replaying every
 * try, then the reveal, through the rules. One pass: each try is checked against the one before it. A snapshot can't
 * show whether a try came after the reveal; `extendsProgress` refuses tries added to revealed progress.
 */
export function validateProgress(puzzle: TargetPuzzle, snapshot: unknown): ProgressValidation {
  if (!isProgressShaped(snapshot)) return { valid: false, reason: "malformed" };

  let progress = startProgress();
  for (const [tryIndex, steps] of snapshot.tries.entries()) {
    const submission = submitTry(puzzle, progress, steps);
    if (!submission.accepted) {
      const { accepted: _, ...refusal } = submission;
      return { valid: false, tryIndex, ...refusal };
    }
    progress = submission.progress;
  }
  if (!snapshot.revealed) return { valid: true, progress };
  const reveal = revealSolution(puzzle, progress);
  return reveal.accepted
    ? { valid: true, progress: reveal.progress }
    : { valid: false, reason: "revealed_after_solve" };
}

function isProgressShaped(snapshot: unknown): snapshot is TargetProgress {
  if (typeof snapshot !== "object" || snapshot === null) return false;
  const { tries, revealed } = snapshot as Record<string, unknown>;
  return Array.isArray(tries) && tries.length <= MAX_TRIES && tries.every(isStepList) && typeof revealed === "boolean";
}

/** True when `next` keeps every saved try, step for step, and a reveal once made, with no tries after it. */
export function extendsProgress(saved: TargetProgress, next: TargetProgress): boolean {
  if (saved.revealed && !next.revealed) return false;
  if (saved.revealed && next.tries.length > saved.tries.length) return false;
  return saved.tries.every((steps, tryIndex) => {
    const nextSteps = next.tries[tryIndex];
    return nextSteps?.length === steps.length && steps.every((step, index) => sameStepAt(nextSteps, index, step));
  });
}

function sameStepAt(steps: readonly Step[], index: number, step: Step): boolean {
  const stepThere = steps[index];
  return stepThere !== undefined && sameStep(stepThere, step);
}
