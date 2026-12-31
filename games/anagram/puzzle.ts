import { isIntBetween, isRecord } from "../parse";

/** A published Wordsmith puzzle. Stored as JSON in `puzzles.definition`. */
export interface AnagramPuzzle {
  /** 7 distinct lowercase letters a–z, sorted alphabetically. */
  readonly letters: readonly string[];
  /** Every accepted word for this puzzle, lowercase, sorted alphabetically. At least enough for the goal words. */
  readonly words: readonly string[];
  /** The words in `words` that use all 7 letters. At least one. */
  readonly pangrams: readonly string[];
  /** Total score of finding every word. */
  maxScore: number;
  /**
   * The 7 goal words, shortest first, stored since `anagram@3`. Puzzles published before then don't have them, and
   * their goal words are worked out from the puzzle (`goalWordsOf`).
   */
  readonly goalWords?: readonly string[];
}

export const LETTER_COUNT = 7;
export const MIN_WORD_LENGTH = 4;
/** How many goal words every puzzle has: finding them all is what finishes the day. */
export const GOAL_WORD_COUNT = 7;

/** Reads a stored or submitted definition, returning it only if it has the shape of a Wordsmith puzzle. */
export function parsePuzzle(definition: unknown): AnagramPuzzle | undefined {
  if (!isRecord(definition)) return undefined;
  const { letters, words, pangrams, maxScore, goalWords } = definition;
  if (!isListOf(letters, (letter) => /^[a-z]$/.test(letter)) || !isSortedLetterSet(letters)) return undefined;
  const letterSet = new Set(letters);
  const isWordOfPuzzle = (word: string) =>
    word.length >= MIN_WORD_LENGTH && /^[a-z]+$/.test(word) && [...word].every((letter) => letterSet.has(letter));
  if (!isListOf(words, isWordOfPuzzle) || words.length < GOAL_WORD_COUNT) return undefined;
  const wordSet = new Set(words);
  if (wordSet.size !== words.length) return undefined;
  const isPangramOfPuzzle = (word: string) => wordSet.has(word) && usesEveryLetter(word, letters);
  if (!isListOf(pangrams, isPangramOfPuzzle) || pangrams.length === 0 || new Set(pangrams).size !== pangrams.length) {
    return undefined;
  }
  if (!isIntBetween(maxScore, 1)) return undefined;
  const parsed: AnagramPuzzle = {
    letters: [...letters],
    words: [...words],
    pangrams: [...pangrams],
    maxScore,
  };
  if (goalWords === undefined) return parsed;
  return areGoalWordsOf(goalWords, wordSet) ? { ...parsed, goalWords: [...goalWords] } : undefined;
}

/** Stored goal words: 7 distinct words from the puzzle's list, shortest first, each at least `MIN_WORD_LENGTH` letters. */
function areGoalWordsOf(goalWords: unknown, wordSet: ReadonlySet<string>): goalWords is string[] {
  const isGoalWord = (word: string) => word.length >= MIN_WORD_LENGTH && wordSet.has(word);
  return (
    isListOf(goalWords, isGoalWord) &&
    goalWords.length === GOAL_WORD_COUNT &&
    new Set(goalWords).size === GOAL_WORD_COUNT &&
    goalWords.every((word, index) => index === 0 || goalWords[index - 1]!.length <= word.length)
  );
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
  return (
    letters.length === LETTER_COUNT && letters.every((letter, index) => index === 0 || letters[index - 1]! < letter)
  );
}

function isListOf(value: unknown, isValidItem: (item: string) => boolean): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && isValidItem(item));
}
