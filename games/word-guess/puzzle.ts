/** A published Guesswork puzzle. Stored as JSON in `puzzles.definition`. */
export interface WordGuessPuzzle {
  /** The hidden word: exactly 5 lowercase letters a–z. */
  answer: string;
}

export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;

/** Whether a word has the shape of a Guesswork word: exactly five lowercase letters a–z. */
export function isFiveLetterWord(word: string): boolean {
  return /^[a-z]{5}$/.test(word);
}

/** Reads a stored or submitted definition, returning it only if it has the shape of a Guesswork puzzle. */
export function parsePuzzle(definition: unknown): WordGuessPuzzle | undefined {
  if (typeof definition !== "object" || definition === null) return undefined;
  const { answer } = definition as { answer?: unknown };
  if (typeof answer !== "string" || !isFiveLetterWord(answer)) return undefined;
  return { answer };
}

/** What may never repeat across Guesswork puzzles: the answer. */
export function repeatKeyOf(puzzle: WordGuessPuzzle): string {
  return puzzle.answer;
}
