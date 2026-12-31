import type { WordGuessOutcome } from "./game";

/** A finished Guesswork play as friends see it: "Solved in 4", or "Missed". No guesses, no letters. */
export function summarizeOutcome(outcome: WordGuessOutcome): string {
  return outcome.solved ? `Solved in ${outcome.guesses}` : "Missed";
}
