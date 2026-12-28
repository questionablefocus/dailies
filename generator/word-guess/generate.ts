import type { WordGuessPuzzle } from "../../games/word-guess/puzzle";
import { createSeededRandom } from "../seeded-random";

export const WORD_GUESS_GENERATOR_VERSION = "word-guess@1";

/** Picks an answer that hasn't been used yet, at random from the puzzle's seed. */
export function generateWordGuessPuzzle(
  seed: string,
  answers: readonly string[],
  usedAnswers: ReadonlySet<string>,
): WordGuessPuzzle {
  const unusedAnswers = answers.filter((answer) => !usedAnswers.has(answer));
  if (unusedAnswers.length === 0) throw new Error("Every Guesswork answer has been used");
  const random = createSeededRandom(seed);
  const answer = unusedAnswers[Math.floor(random() * unusedAnswers.length)] as string;
  return { answer };
}
