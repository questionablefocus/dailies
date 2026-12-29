import type { TargetPuzzle } from "../../../games/target/puzzle";
import { OPERATOR_SYMBOLS, type Step, type StepRecord, stepThrough, type TryRecord } from "../../../games/target/steps";

/**
 * Steps through a try the rules have already accepted, such as the try in progress, a recorded try or the puzzle's
 * solution. Throws if the rules refuse it, since then the game has gone wrong.
 */
export function workThrough(puzzle: TargetPuzzle, steps: readonly Step[]): TryRecord {
  const stepped = stepThrough(puzzle, steps);
  if (!stepped.accepted) throw new Error(`A Target try the rules accepted is now refused (${stepped.reason})`);
  return stepped.record;
}

/** A step written out, such as "100 × 8 = 800". */
export function lineOf({ left, step, right, made }: StepRecord): string {
  return `${left.value} ${OPERATOR_SYMBOLS[step.operator]} ${right.value} = ${made.value}`;
}
