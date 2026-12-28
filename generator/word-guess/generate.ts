import type { WordGuessPuzzle } from "../../games/word-guess/puzzle";
import { createSeededRandom, puzzleSeed } from "../seeded-random";

export const WORD_GUESS_GENERATOR_VERSION = "word-guess@1";

/** Picks the answer for a date from the answers that haven't been used yet. */
export function generateWordGuessPuzzle(
  date: string,
  answers: readonly string[],
  usedAnswers: ReadonlySet<string>,
): WordGuessPuzzle {
  const unusedAnswers = answers.filter((answer) => !usedAnswers.has(answer));
  if (unusedAnswers.length === 0) throw new Error("Every Guesswork answer has been used");
  const random = createSeededRandom(puzzleSeed("word-guess", date));
  const answer = unusedAnswers[Math.floor(random() * unusedAnswers.length)] as string;
  return { answer };
}
