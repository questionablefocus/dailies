import type { AnagramProgress } from "./progress";
import { MIN_WORD_LENGTH, type AnagramPuzzle } from "./puzzle";
import { isPangram, scoreWord } from "./scoring";

export type WordRejection = "too_short" | "letters_not_in_puzzle" | "not_in_word_list" | "already_found";

/** A word in the puzzle's word list scores; one of its bonus words is a bonus word, which never scores. */
export type WordKind = "scoring" | "bonus";

export type WordCheck =
  | { accepted: true; kind: "scoring"; word: string; points: number; isPangram: boolean }
  | { accepted: true; kind: "bonus"; word: string }
  | { accepted: false; word: string; reason: WordRejection };

export function normaliseWord(input: string): string {
  return input.trim().toLowerCase();
}

/** Checks a submitted word against the puzzle and the words the player has already found, scoring and bonus. */
export function checkWord(puzzle: AnagramPuzzle, progress: AnagramProgress, input: string): WordCheck {
  const word = normaliseWord(input);
  if (word.length < MIN_WORD_LENGTH) return { accepted: false, word, reason: "too_short" };
  if (!usesOnlyPuzzleLetters(puzzle, word)) return { accepted: false, word, reason: "letters_not_in_puzzle" };
  const kind = kindOf(puzzle, word);
  if (!kind) return { accepted: false, word, reason: "not_in_word_list" };
  if (progress.foundWords.includes(word) || progress.bonusWords.includes(word)) {
    return { accepted: false, word, reason: "already_found" };
  }
  if (kind === "bonus") return { accepted: true, kind, word };
  return { accepted: true, kind, word, points: scoreWord(word), isPangram: isPangram(word) };
}

function kindOf(puzzle: AnagramPuzzle, word: string): WordKind | undefined {
  if (puzzle.words.includes(word)) return "scoring";
  if (puzzle.bonusWords.includes(word)) return "bonus";
  return undefined;
}

function usesOnlyPuzzleLetters(puzzle: AnagramPuzzle, word: string): boolean {
  return [...word].every((letter) => puzzle.letters.includes(letter));
}
