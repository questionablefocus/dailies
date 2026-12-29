import { OPERATOR_SYMBOLS, type StepRecord } from "../../../games/target/steps";

/** A step written out, such as "100 × 8 = 800". */
export function lineOf({ left, step, right, made }: StepRecord): string {
  return `${left.value} ${OPERATOR_SYMBOLS[step.operator]} ${right.value} = ${made.value}`;
}
