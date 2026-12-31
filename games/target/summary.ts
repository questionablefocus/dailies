import { pluralise } from "../counts";
import { isOnPar, type TargetOutcome } from "./outcome";

/**
 * A solved Target play as friends see it: "Solved · 4 numbers, on par" or "Solved · 5 numbers, 2 over par". Only a
 * solved play is finished, so only a solved one is ever summed up.
 */
export function summarizeOutcome(outcome: TargetOutcome): string {
  if (!outcome.solved) throw new Error("Only a solved Target play is summed up");
  const againstPar = isOnPar(outcome) ? "on par" : `${outcome.numbersUsed - outcome.par} over par`;
  return `Solved · ${pluralise(outcome.numbersUsed, "number")}, ${againstPar}`;
}
