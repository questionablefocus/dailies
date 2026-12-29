import { MIN_WORD_LENGTH, type AnagramPuzzle } from "./puzzle";
import { isPangram, scoreWord } from "./scoring";

export type WordRejection = "too_short" | "letters_not_in_puzzle" | "not_in_word_list" | "already_found";

export type WordCheck =
  | { accepted: true; word: string; points: number; isPangram: boolean }
  | { accepted: false; word: string; reason: WordRejection };

export function normaliseWord(input: string): string {
  return input.trim().toLowerCase();
}

/** Checks a submitted word against the puzzle and the words the player has already found. */
export function checkWord(puzzle: AnagramPuzzle, foundWords: readonly string[], input: string): WordCheck {
  const word = normaliseWord(input);
  const rejection = findRejection(puzzle, foundWords, word);
  if (rejection) {
    return { accepted: false, word, reason: rejection };
  }
  return { accepted: true, word, points: scoreWord(word), isPangram: isPangram(word) };
}

function findRejection(puzzle: AnagramPuzzle, foundWords: readonly string[], word: string): WordRejection | undefined {
  if (word.length < MIN_WORD_LENGTH) return "too_short";
  if (!usesOnlyPuzzleLetters(puzzle, word)) return "letters_not_in_puzzle";
  if (!puzzle.words.includes(word)) return "not_in_word_list";
  if (foundWords.includes(word)) return "already_found";
  return undefined;
}

function usesOnlyPuzzleLetters(puzzle: AnagramPuzzle, word: string): boolean {
  return [...word].every((letter) => puzzle.letters.includes(letter));
}
