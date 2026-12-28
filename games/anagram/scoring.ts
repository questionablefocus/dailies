import { LETTER_COUNT, MIN_WORD_LENGTH } from "./puzzle";

export const PANGRAM_BONUS = 7;

export function isPangram(word: string): boolean {
  return new Set(word).size === LETTER_COUNT;
}

/** 4-letter words score 1, longer words score 1 per letter, pangrams score 7 extra. */
export function scoreWord(word: string): number {
  const baseScore = word.length === MIN_WORD_LENGTH ? 1 : word.length;
  return isPangram(word) ? baseScore + PANGRAM_BONUS : baseScore;
}

export function totalScore(words: readonly string[]): number {
  return words.reduce((sum, word) => sum + scoreWord(word), 0);
}
