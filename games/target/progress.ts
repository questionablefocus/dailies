import type { PublicTargetPuzzle } from "./puzzle";
import { isStepList, normaliseStep, playTry, sameStep, type Step } from "./steps";

/**
 * A player's progress on one puzzle: the try that made the target, or no steps before then. Only a solve is saved, so
 * a stored play is solved and never changes after. Stored as JSON in `plays.progress`.
 */
export interface TargetProgress {
  steps: Step[];
}

export function startProgress(): TargetProgress {
  return { steps: [] };
}

/** A play has started once it is solved: the try in progress isn't saved, so until then there is nothing to save. */
export function hasStarted(progress: TargetProgress): boolean {
  return progress.steps.length > 0;
}

/** The progress of a play solved by `steps`, or undefined if the rules refuse them or they don't make the target. */
export function progressSolvedBy(puzzle: PublicTargetPuzzle, steps: readonly Step[]): TargetProgress | undefined {
  const played = playTry(puzzle, steps);
  if (!played.accepted || !played.result.reachedTarget) return undefined;
  return { steps: steps.map(normaliseStep) };
}

/**
 * Reads progress sent by a client or stored earlier (on the server or in a browser), re-checking it with the rules.
 * Progress is `{ steps }`: none, or a try that makes the target. Progress saved before banking was removed,
 * `{ tries, revealed: false }`, is read too: a solve was always its last try, so a play whose last try made the target
 * stays solved with that try, and any other is not yet solved (its banked tries are dropped).
 */
export function readProgress(puzzle: PublicTargetPuzzle, value: unknown): TargetProgress | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { steps, tries, revealed } = value as Record<string, unknown>;
  if (Array.isArray(tries) && revealed === false) return progressFromBankedTries(puzzle, tries);
  if (Array.isArray(steps) && steps.length === 0) return startProgress();
  return isStepList(steps) ? progressSolvedBy(puzzle, steps) : undefined;
}

function progressFromBankedTries(puzzle: PublicTargetPuzzle, tries: unknown[]): TargetProgress | undefined {
  const lastTry = tries.at(-1);
  if (lastTry === undefined) return startProgress();
  if (!isStepList(lastTry)) return undefined;
  const played = playTry(puzzle, lastTry);
  if (!played.accepted) return undefined;
  return played.result.reachedTarget ? { steps: lastTry.map(normaliseStep) } : startProgress();
}

/** True when `next` keeps the saved solve: a solved play never changes. */
export function extendsProgress(saved: TargetProgress, next: TargetProgress): boolean {
  return !hasStarted(saved) || sameSteps(saved.steps, next.steps);
}

function sameSteps(first: readonly Step[], second: readonly Step[]): boolean {
  return (
    first.length === second.length &&
    first.every((step, index) => {
      const other = second[index];
      return other !== undefined && sameStep(step, other);
    })
  );
}
