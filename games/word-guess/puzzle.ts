/** A published Guesswork puzzle. Stored as JSON in `puzzles.definition`. */
export interface WordGuessPuzzle {
  /** The hidden word: exactly 5 lowercase letters a–z. */
  answer: string;
}

export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;

/** Reads a stored or submitted definition, returning it only if it has the shape of a Guesswork puzzle. */
export function parsePuzzle(definition: unknown): WordGuessPuzzle | undefined {
  if (typeof definition !== "object" || definition === null) return undefined;
  const { answer } = definition as { answer?: unknown };
  if (typeof answer !== "string" || !/^[a-z]{5}$/.test(answer)) return undefined;
  return { answer };
}
