import { isStepList, type Step, type TargetPuzzle } from "./puzzle";
import { playTry, type TryRejection, type TryResult } from "./steps";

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

export function startProgress(): TargetProgress {
  return { tries: [], revealed: false };
}

/** A play has started once a try is recorded or a solution revealed; until then there is nothing to save. */
export function hasStarted(progress: TargetProgress): boolean {
  return progress.tries.length > 0 || progress.revealed;
}

/** Where a play stands, worked out by replaying its tries. */
export interface TargetStanding {
  solved: boolean;
  revealed: boolean;
  /** The try that made the target, if any. */
  solvingTry: TryResult | undefined;
  /** The value nearest the target among recorded tries (the target once solved); undefined before the first try. */
  closest: number | undefined;
}

/** Progress is replayed with the rules, so it is assumed valid here (see `validateProgress`). */
export function standingOf(puzzle: TargetPuzzle, progress: TargetProgress): TargetStanding {
  const results = progress.tries.flatMap((steps) => {
    const played = playTry(puzzle, steps);
    return played.accepted ? [played.result] : [];
  });
  const solvingTry = results.find((result) => result.reachedTarget);
  return { solved: solvingTry !== undefined, revealed: progress.revealed, solvingTry, closest: results.at(-1)?.value };
}

/** A Target play is finished once it is solved or revealed. */
export function isFinished(play: { solved: boolean; revealed: boolean }): boolean {
  return play.solved || play.revealed;
}

export type SubmitTryRejection =
  | TryRejection
  /** The puzzle was already solved or revealed. */
  | "finished"
  /** A banked try must be strictly closer to the target than the closest so far. */
  | "not_closer";

export type SubmitTryResult =
  | { accepted: true; progress: TargetProgress; result: TryResult }
  | { accepted: false; reason: SubmitTryRejection; stepIndex?: number };

/**
 * Records a try: one that makes the target solves the puzzle, and any other is banked as the closest so far, which
 * it must be.
 */
export function submitTry(puzzle: TargetPuzzle, progress: TargetProgress, steps: readonly Step[]): SubmitTryResult {
  const standing = standingOf(puzzle, progress);
  if (isFinished(standing)) return { accepted: false, reason: "finished" };

  const played = playTry(puzzle, steps);
  if (!played.accepted) return played;
  if (!played.result.reachedTarget && !isCloser(puzzle, played.result.value, standing.closest)) {
    return { accepted: false, reason: "not_closer" };
  }
  return {
    accepted: true,
    progress: { ...progress, tries: [...progress.tries, [...steps]] },
    result: played.result,
  };
}

export function distanceFromTarget(puzzle: TargetPuzzle, value: number): number {
  return Math.abs(value - puzzle.target);
}

function isCloser(puzzle: TargetPuzzle, value: number, closest: number | undefined): boolean {
  return closest === undefined || distanceFromTarget(puzzle, value) < distanceFromTarget(puzzle, closest);
}

export type RevealResult = { accepted: true; progress: TargetProgress } | { accepted: false; reason: "finished" };

/** Gives up: shows the puzzle's solution and finishes the puzzle unsolved. */
export function revealSolution(puzzle: TargetPuzzle, progress: TargetProgress): RevealResult {
  if (isFinished(standingOf(puzzle, progress))) return { accepted: false, reason: "finished" };
  return { accepted: true, progress: { ...progress, revealed: true } };
}

export type ProgressValidation =
  | { valid: true; progress: TargetProgress }
  | { valid: false; reason: "malformed" }
  | { valid: false; reason: SubmitTryRejection; tryIndex: number; stepIndex?: number };

/**
 * Re-checks a progress snapshot sent by a client (for example before saving it on the server) by replaying every
 * try, then the reveal, through the rules.
 */
export function validateProgress(puzzle: TargetPuzzle, snapshot: unknown): ProgressValidation {
  if (!isProgressShaped(snapshot)) return { valid: false, reason: "malformed" };

  let progress = startProgress();
  for (const [tryIndex, steps] of snapshot.tries.entries()) {
    const submission = submitTry(puzzle, progress, steps);
    if (!submission.accepted)
      return { valid: false, reason: submission.reason, tryIndex, stepIndex: submission.stepIndex };
    progress = submission.progress;
  }
  if (snapshot.revealed) {
    const reveal = revealSolution(puzzle, progress);
    if (!reveal.accepted) return { valid: false, reason: reveal.reason, tryIndex: progress.tries.length };
    progress = reveal.progress;
  }
  return { valid: true, progress: copyOfSteps(progress) };
}

function isProgressShaped(snapshot: unknown): snapshot is TargetProgress {
  if (typeof snapshot !== "object" || snapshot === null) return false;
  const { tries, revealed } = snapshot as Record<string, unknown>;
  return Array.isArray(tries) && tries.every(isStepList) && typeof revealed === "boolean";
}

/** Keeps only the step fields, so anything else a client sent isn't saved. */
function copyOfSteps(progress: TargetProgress): TargetProgress {
  const tries = progress.tries.map((steps) => steps.map(({ left, operator, right }) => ({ left, operator, right })));
  return { tries, revealed: progress.revealed };
}

/** True when `next` keeps every saved try, step for step, and a reveal once made. */
export function extendsProgress(saved: TargetProgress, next: TargetProgress): boolean {
  if (saved.revealed && !next.revealed) return false;
  return saved.tries.every((steps, index) => {
    const nextSteps = next.tries[index];
    return nextSteps !== undefined && sameSteps(steps, nextSteps);
  });
}

function sameSteps(first: readonly Step[], second: readonly Step[]): boolean {
  return (
    first.length === second.length &&
    first.every(
      (step, index) =>
        step.left === second[index]!.left &&
        step.operator === second[index]!.operator &&
        step.right === second[index]!.right,
    )
  );
}
