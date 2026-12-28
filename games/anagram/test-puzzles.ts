import type { AnagramPuzzle } from "./puzzle";
import { isPangram, totalScore } from "./scoring";

/** Builds a puzzle from alphabetically sorted letters and words. */
export function puzzleWith(letters: string, words: string[]): AnagramPuzzle {
  return {
    letters: [...letters],
    words,
    pangrams: words.filter(isPangram),
    maxScore: totalScore(words),
  };
}

/** Letters a c e l n r t. Max score 39: one pangram (central, 14), three 5-letter words, one 6-letter word, four 4-letter words. */
export const centralPuzzle = puzzleWith("acelnrt", [
  "acre",
  "care",
  "central",
  "crane",
  "lace",
  "race",
  "react",
  "rental",
  "trace",
]);
