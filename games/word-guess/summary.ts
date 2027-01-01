import type { WordGuessOutcome } from "./game";

/** What friends get of a finished Guesswork play: whether it was solved, and in how many guesses. */
export type GuessworkFriendsOutcome = Pick<WordGuessOutcome, "solved" | "guesses">;

export function outcomeForFriends({ solved, guesses }: WordGuessOutcome): GuessworkFriendsOutcome {
  return { solved, guesses };
}

/** A finished Guesswork play as friends see it: "Solved in 4", or "Missed". No guesses, no letters. */
export function summarizeOutcome(outcome: GuessworkFriendsOutcome): string {
  return outcome.solved ? `Solved in ${outcome.guesses}` : "Missed";
}
