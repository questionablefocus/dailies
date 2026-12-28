import { MIN_WORD_LENGTH, type AnagramPuzzle } from "./puzzle";
import { isPangram, scoreWord } from "./scoring";

export type WordRejection = "too-short" | "letters-not-in-puzzle" | "not-in-word-list" | "already-found";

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
  if (word.length < MIN_WORD_LENGTH) return "too-short";
  if (!usesOnlyPuzzleLetters(puzzle, word)) return "letters-not-in-puzzle";
  if (!puzzle.words.includes(word)) return "not-in-word-list";
  if (foundWords.includes(word)) return "already-found";
  return undefined;
}

function usesOnlyPuzzleLetters(puzzle: AnagramPuzzle, word: string): boolean {
  return [...word].every((letter) => puzzle.letters.includes(letter));
}
