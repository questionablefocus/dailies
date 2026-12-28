import type { ProgressRules } from "../progress-rules";
import { validProgress } from "../progress-rules";
import { type AnagramProgress, extendsProgress, mergeProgress, validateProgress } from "./progress";
import { type AnagramPuzzle, parsePuzzle } from "./puzzle";

/** Wordsmith's saved progress rules. A puzzle carries its own word list, so progress is checked against it alone. */
export const wordsmithProgressRules: ProgressRules<AnagramPuzzle, AnagramProgress> = {
  game: "anagram",
  parsePuzzle,
  parseStoredProgress: (puzzle, stored) => validProgress(validateProgress(puzzle, stored)),
  extendsProgress,
  mergeProgress,
};
