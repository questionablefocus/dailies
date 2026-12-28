/** A published Wordsmith puzzle. Stored as JSON in `puzzles.definition`. */
export interface AnagramPuzzle {
  /** 7 distinct lowercase letters a–z, sorted alphabetically. */
  letters: string[];
  /** Every accepted word for this puzzle, lowercase, sorted alphabetically. */
  words: string[];
  /** The words in `words` that use all 7 letters. At least one. */
  pangrams: string[];
  /** Total score of finding every word. */
  maxScore: number;
}

export const LETTER_COUNT = 7;
export const MIN_WORD_LENGTH = 4;
