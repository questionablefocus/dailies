import type { ProgressRules } from "../progress-rules";
import { validProgress } from "../progress-rules";
import { extendsProgress, NO_PROGRESS, validateProgress, type WordGuessProgress } from "./game";
import { isFiveLetterWord, parsePuzzle, type WordGuessPuzzle } from "./puzzle";

/**
 * Guesswork's saved progress rules. Saved guesses were checked against the word lists when they were made, so they
 * are read back as any five-letter words. Guesses are made in order, so progress from two places isn't merged.
 */
export const guessworkProgressRules: ProgressRules<WordGuessPuzzle, WordGuessProgress> = {
  game: "word-guess",
  startProgress: () => NO_PROGRESS,
  parsePuzzle,
  parseStoredProgress: (puzzle, stored) => validProgress(validateProgress(puzzle, stored, isFiveLetterWord)),
  extendsProgress,
};
