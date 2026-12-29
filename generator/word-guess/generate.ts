import type { WordGuessPuzzle } from "../../games/word-guess/puzzle";
import { pickUnused } from "../seeded-random";

export const WORD_GUESS_GENERATOR_VERSION = "word-guess@1";

/** Picks an answer that hasn't been used yet, at random from the puzzle's seed. */
export function generateWordGuessPuzzle(
  seed: string,
  answers: readonly string[],
  usedAnswers: ReadonlySet<string>,
): WordGuessPuzzle {
  const answer = pickUnused(seed, answers, usedAnswers);
  if (answer === undefined) throw new Error("Every Guesswork answer has been used");
  return { answer };
}
