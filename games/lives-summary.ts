import { pluralise } from "./counts";
import { LIVES, type LivesOutcome } from "./lives";

/** A solved lives game's play (Sum Strike, Number Cross) as friends see it: "Solved · 2 lives left". */
export function summarizeLivesOutcome(outcome: LivesOutcome): string {
  if (!outcome.solved) return "Not solved";
  return `Solved · ${pluralise(LIVES - outcome.mistakes, "life", "lives")} left`;
}
