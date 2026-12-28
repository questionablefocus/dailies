import type { ProgressRules } from "~/play/progress-rules";

import {
  type AnagramProgress,
  extendsProgress,
  mergeProgress,
  validateProgress,
} from "../../../games/anagram/progress";
import { parsePuzzle } from "../../../games/anagram/puzzle";

/** Wordsmith's rules for saving progress on a puzzle. Found words are a set, so progress from elsewhere merges. */
export function wordsmithProgressRules(definition: unknown): ProgressRules<AnagramProgress> | undefined {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return undefined;
  return {
    parse(value) {
      const validation = validateProgress(puzzle, value);
      return validation.valid ? validation.progress : undefined;
    },
    extendsProgress,
    reconcile: (saved, unsaved) => mergeProgress(puzzle, saved, unsaved),
  };
}
