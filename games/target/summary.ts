import { pluralise } from "../counts";
import type { TargetOutcome } from "./outcome";

/** A solved Target play as friends see it: "Solved · 4 numbers, on par" or "Solved · 5 numbers, 1 over par". */
export function summarizeOutcome(outcome: TargetOutcome): string {
  if (!outcome.solved) return "Not solved";
  const overPar = outcome.numbersUsed - outcome.par;
  const againstPar = overPar <= 0 ? "on par" : `${overPar} over par`;
  return `Solved · ${pluralise(outcome.numbersUsed, "number")}, ${againstPar}`;
}
