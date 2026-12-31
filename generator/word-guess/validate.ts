import { WORD_LENGTH } from "../../games/word-guess/puzzle";
import { binarySearch } from "../sorted";

export interface WordGuessValidationContext {
  /** Sorted answer list (`data/words/word-guess-answers.txt`), searched directly without allocating a Set. */
  answers: readonly string[];
  usedAnswers: ReadonlySet<string>;
}

const FIVE_LOWERCASE_LETTERS = new RegExp(`^[a-z]{${WORD_LENGTH}}$`);

/**
 * Lists everything wrong with a Guesswork puzzle definition. No problems means it can be published. Every answer is
 * also a valid guess: the word-list tests check that over the whole answer list.
 */
export function validateWordGuessPuzzle(
  definition: unknown,
  { answers, usedAnswers }: WordGuessValidationContext,
): string[] {
  const answer = (definition as { answer?: unknown } | null)?.answer;
  if (typeof answer !== "string" || !FIVE_LOWERCASE_LETTERS.test(answer)) {
    return [`answer must be ${WORD_LENGTH} lowercase letters a–z, got ${JSON.stringify(answer)}`];
  }
  const problems: string[] = [];
  if (binarySearch(answers, answer) === -1) problems.push(`answer "${answer}" is not in the answer list`);
  if (usedAnswers.has(answer)) problems.push(`answer "${answer}" has been used before`);
  return problems;
}
