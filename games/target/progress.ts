import type { PublicTargetPuzzle } from "./puzzle";
import { isStepList, normaliseStep, playTry, sameStep, type Step } from "./steps";

/**
 * A player's progress on one puzzle. Stored as JSON in `plays.progress`. The try in progress isn't saved: a play is
 * saved once the player makes their first step (`{ started: true, steps: [] }`) and again when they solve it
 * (`{ started: true, steps }`, the try that made the target). A solve never changes once saved.
 */
export interface TargetProgress {
  /** True once the player has made a step, so the play counts as tried. */
  started: boolean;
  /** The try that made the target, or no steps before then. */
  steps: Step[];
}

export function startProgress(): TargetProgress {
  return { started: false, steps: [] };
}

/** A play the player has tried but not yet solved. */
export function startedProgress(): TargetProgress {
  return { started: true, steps: [] };
}

/** A play has started once the player makes their first step; until then there is nothing to save. */
export function hasStarted(progress: TargetProgress): boolean {
  return progress.started;
}

/** The progress of a play solved by `steps`, or undefined if the rules refuse them or they don't make the target. */
export function progressSolvedBy(puzzle: PublicTargetPuzzle, steps: readonly Step[]): TargetProgress | undefined {
  const played = playTry(puzzle, steps);
  if (!played.accepted || !played.result.reachedTarget) return undefined;
  return { started: true, steps: steps.map(normaliseStep) };
}

/**
 * Reads progress sent by a client or stored earlier (on the server or in a browser), re-checking a solve with the
 * rules. Progress saved before banking was removed, `{ tries, revealed: false }`, is read too: a solve was always its
 * last try, so a play whose last try made the target stays solved with that try, and any other is started but not yet
 * solved (its banked tries are dropped).
 */
export function readProgress(puzzle: PublicTargetPuzzle, value: unknown): TargetProgress | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { started, steps, tries, revealed } = value as Record<string, unknown>;
  if (Array.isArray(tries) && revealed === false) {
    const lastTry = tries.at(-1);
    return (isStepList(lastTry) && progressSolvedBy(puzzle, lastTry)) || startedProgress();
  }
  if (!Array.isArray(steps)) return undefined;
  if (steps.length === 0 && typeof started === "boolean") return started ? startedProgress() : startProgress();
  return started === true && isStepList(steps) ? progressSolvedBy(puzzle, steps) : undefined;
}

/** True when `next` carries on from `saved`: a started play stays started, and a solve never changes. */
export function extendsProgress(saved: TargetProgress, next: TargetProgress): boolean {
  if (saved.steps.length > 0) return sameSteps(saved.steps, next.steps);
  return !saved.started || next.started;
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
