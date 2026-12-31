import { summarizeLivesOutcome } from "../lives-summary";
import type { SumStrikeOutcome } from "./outcome";

/** A solved Sum Strike play as friends see it: "Solved · 2 lives left". No grid. */
export function summarizeOutcome(outcome: SumStrikeOutcome): string {
  return summarizeLivesOutcome(outcome);
}
