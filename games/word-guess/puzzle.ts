/** A published Guesswork puzzle. Stored as JSON in `puzzles.definition`. */
export interface WordGuessPuzzle {
  /** The hidden word: exactly 5 lowercase letters a–z. */
  answer: string;
}

export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;
