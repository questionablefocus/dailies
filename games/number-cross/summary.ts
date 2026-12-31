import { summarizeLivesOutcome } from "../lives-summary";
import type { NumberCrossOutcome } from "./outcome";

/** A solved Number Cross play as friends see it: "Solved · 2 lives left". No size, no grid. */
export function summarizeOutcome(outcome: NumberCrossOutcome): string {
  return summarizeLivesOutcome(outcome);
}
