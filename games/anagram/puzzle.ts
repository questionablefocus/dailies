/** A published Wordsmith puzzle. Stored as JSON in `puzzles.definition`. */
export interface AnagramPuzzle {
  /** 7 distinct lowercase letters a–z, sorted alphabetically. */
  letters: string[];
  /** Every accepted word for this puzzle, lowercase, sorted alphabetically. At least enough for the goal words. */
  words: string[];
  /** The words in `words` that use all 7 letters. At least one. */
  pangrams: string[];
  /** Total score of finding every word. */
  maxScore: number;
}

export const LETTER_COUNT = 7;
export const MIN_WORD_LENGTH = 4;
/** How many goal words every puzzle has: finding them all is what finishes the day. */
export const GOAL_WORD_COUNT = 7;

/** Reads a stored or submitted definition, returning it only if it has the shape of a Wordsmith puzzle. */
export function parsePuzzle(definition: unknown): AnagramPuzzle | undefined {
  if (typeof definition !== "object" || definition === null) return undefined;
  const { letters, words, pangrams, maxScore } = definition as Record<string, unknown>;
  if (!isListOf(letters, (letter) => /^[a-z]$/.test(letter)) || !isSortedLetterSet(letters)) return undefined;
  if (!isListOf(words, (word) => /^[a-z]+$/.test(word)) || words.length < GOAL_WORD_COUNT) return undefined;
  const isPangramOfPuzzle = (word: string) => words.includes(word) && usesEveryLetter(word, letters);
  if (!isListOf(pangrams, isPangramOfPuzzle) || pangrams.length === 0) return undefined;
  if (typeof maxScore !== "number" || !Number.isInteger(maxScore) || maxScore <= 0) return undefined;
  return { letters, words, pangrams, maxScore };
}

/** What may never repeat across Wordsmith puzzles: the letter set, such as "acelnrt" (`parsePuzzle` requires sorted letters). */
export function repeatKeyOf(puzzle: AnagramPuzzle): string {
  return puzzle.letters.join("");
}

/** True when the word uses every one of the letters and no others. */
function usesEveryLetter(word: string, letters: readonly string[]): boolean {
  const used = new Set(word);
  return used.size === letters.length && letters.every((letter) => used.has(letter));
}

/** Seven distinct letters in alphabetical order. */
function isSortedLetterSet(letters: readonly string[]): boolean {
  return new Set(letters).size === LETTER_COUNT && letters.join("") === letters.toSorted().join("");
}

function isListOf(value: unknown, isValidItem: (item: string) => boolean): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && isValidItem(item));
}
