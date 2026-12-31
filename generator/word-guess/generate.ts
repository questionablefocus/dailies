import { gameBySlug } from "../../games/catalog";
import type { WordGuessPuzzle } from "../../games/word-guess/puzzle";
import { pickUnusedOrWarn, PoolExhaustedError } from "../seeded-random";

export const WORD_GUESS_GENERATOR_VERSION = "word-guess@1";

/** Picks an answer that hasn't been used yet, at random from the puzzle's seed. */
export function generateWordGuessPuzzle(
  seed: string,
  answers: readonly string[],
  usedAnswers: ReadonlySet<string>,
): WordGuessPuzzle {
  const gameName = gameBySlug["word-guess"].name;
  const answer = pickUnusedOrWarn(seed, answers, usedAnswers, gameName);
  if (answer === undefined) throw new PoolExhaustedError(`Every ${gameName} answer has been used`);
  return { answer };
}
