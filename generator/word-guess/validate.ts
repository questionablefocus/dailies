import { WORD_LENGTH } from "../../games/word-guess/puzzle";

export interface WordGuessValidationContext {
  answers: ReadonlySet<string>;
  guesses: ReadonlySet<string>;
  usedAnswers: ReadonlySet<string>;
}

const FIVE_LOWERCASE_LETTERS = new RegExp(`^[a-z]{${WORD_LENGTH}}$`);

/** Lists everything wrong with a Guesswork puzzle definition. No problems means it can be published. */
export function validateWordGuessPuzzle(
  definition: unknown,
  { answers, guesses, usedAnswers }: WordGuessValidationContext,
): string[] {
  const answer = (definition as { answer?: unknown } | null)?.answer;
  if (typeof answer !== "string" || !FIVE_LOWERCASE_LETTERS.test(answer)) {
    return [`answer must be ${WORD_LENGTH} lowercase letters a–z, got ${JSON.stringify(answer)}`];
  }
  const problems: string[] = [];
  if (!answers.has(answer)) problems.push(`answer "${answer}" is not in the answer list`);
  if (!guesses.has(answer)) problems.push(`answer "${answer}" is not in the valid-guess list`);
  if (usedAnswers.has(answer)) problems.push(`answer "${answer}" has been used before`);
  return problems;
}
