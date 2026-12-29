import type { TargetPuzzle } from "../../../games/target/puzzle";
import { applyStep, type Operator, type Step, startTry, type WorkingNumber } from "../../../games/target/steps";

export const OPERATOR_SYMBOLS: Record<Operator, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };
export const OPERATOR_NAMES: Record<Operator, string> = { "+": "plus", "-": "minus", "*": "times", "/": "divided by" };

/** One step written out, such as "100 × 8 = 800". */
export interface WorkingLine {
  text: string;
  made: WorkingNumber;
}

/** A try worked through from its steps: the numbers still to use, and each step written out. */
export interface Working {
  available: readonly WorkingNumber[];
  lines: WorkingLine[];
  /** The latest step's result; undefined before the first step. */
  latest: WorkingNumber | undefined;
}

/** Works through steps the rules have already accepted, such as a try in progress or a solution. */
export function workThrough(puzzle: TargetPuzzle, steps: readonly Step[]): Working {
  let tryInPlay = startTry(puzzle);
  const lines: WorkingLine[] = [];
  for (const step of steps) {
    const valueOf = (id: number) => tryInPlay.available.find((number) => number.id === id)?.value;
    const played = applyStep(tryInPlay, step);
    if (!played.accepted) break;
    const text = `${valueOf(step.left)} ${OPERATOR_SYMBOLS[step.operator]} ${valueOf(step.right)} = ${played.made.value}`;
    lines.push({ text, made: played.made });
    tryInPlay = played.tryInPlay;
  }
  return { available: tryInPlay.available, lines, latest: lines.at(-1)?.made };
}
