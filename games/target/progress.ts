import { isRecord } from "../parse";
import type { PublicTargetPuzzle } from "./puzzle";
import { isStepList, normaliseStep, playTry, sameStep, type Step } from "./steps";

/**
 * A player's progress on one puzzle. Stored as JSON in `plays.progress`. The try in progress isn't saved: a play is
 * saved once the player makes their first step (`{ started: true, steps: [] }`) and again when they solve it
 * (`{ started: true, steps }`, the try that made the target). A solve never changes once saved.
 */
export type TargetProgress =
  /** Before the player's first step: never saved. */
  | { started: false; readonly steps: readonly never[] }
  /** Once the player has made a step, so the play counts as tried: `steps` is the try that made the target, if any. */
  | { started: true; readonly steps: readonly Step[] };

/** Upper bound on retired banked tries when reading stored progress from before banking was removed. */
const MAX_BANKED_TRIES = 100;

export function startProgress(): TargetProgress {
  return { started: false, steps: [] };
}

/** A fresh started, not-yet-solved progress value. */
export function startedProgress(): TargetProgress {
  return { started: true, steps: [] };
}

/** A play the player has tried but not yet solved. */
export const STARTED_PROGRESS: Readonly<TargetProgress> = Object.freeze({ started: true, steps: Object.freeze([]) });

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

/** The progress once the player has made `steps` in their try: solved if they make the target, else started. */
export function progressAfterStep(
  puzzle: PublicTargetPuzzle,
  progress: TargetProgress,
  steps: readonly Step[],
): TargetProgress {
  if (progress.steps.length > 0 || steps.length === 0) return progress;
  return progressSolvedBy(puzzle, steps) ?? (hasStarted(progress) ? progress : startedProgress());
}

/**
 * Reads progress sent by a client for a new save, re-checking a solve with the rules. Retired banked-tries progress is
 * not accepted for new saves (see `readProgress` for stored rows).
 */
export function parseProgress(puzzle: PublicTargetPuzzle, value: unknown): TargetProgress | undefined {
  if (!isRecord(value)) return undefined;
  const { started, steps } = value;
  if (!Array.isArray(steps)) return undefined;
  if (steps.length === 0 && typeof started === "boolean") return started ? startedProgress() : startProgress();
  return started === true && isStepList(steps) ? progressSolvedBy(puzzle, steps) : undefined;
}

/**
 * Reads progress stored earlier (on the server or in a browser), re-checking a solve with the rules. Progress saved
 * before banking was removed is read too (see `progressFromBankedTries`).
 */
export function readProgress(puzzle: PublicTargetPuzzle, value: unknown): TargetProgress | undefined {
  if (!isRecord(value)) return undefined;
  const { tries, revealed } = value;
  if (tries !== undefined || revealed !== undefined) return progressFromBankedTries(puzzle, tries, revealed);
  return parseProgress(puzzle, value);
}

/**
 * Progress saved before banking was removed: `{ tries, revealed: false }`, every recorded try in order. A solve was
 * always the last try, so a play whose last try made the target stays solved with that try, and one whose last try
 * missed is started but not yet solved (its banked tries are dropped). Only well-formed progress is read: a last try
 * the rules refuse, or anything else malformed, is unreadable, so a corrupt solved play can't quietly become an
 * unsolved one and be overwritten.
 */
function progressFromBankedTries(
  puzzle: PublicTargetPuzzle,
  tries: unknown,
  revealed: unknown,
): TargetProgress | undefined {
  if (revealed !== false || !Array.isArray(tries) || tries.length > MAX_BANKED_TRIES || !tries.every(isStepList)) {
    return undefined;
  }
  const lastTry = tries.at(-1);
  if (lastTry === undefined) return startProgress();
  const played = playTry(puzzle, lastTry);
  if (!played.accepted) return undefined;
  return played.result.reachedTarget ? { started: true, steps: lastTry.map(normaliseStep) } : startedProgress();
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
