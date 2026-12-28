import type { AnagramPuzzle } from "./puzzle";
import { checkWord, type WordCheck, type WordRejection } from "./word-check";

/** A player's progress on one puzzle. Stored as JSON in `plays.progress`. */
export interface AnagramProgress {
  /** Accepted words, normalised, in the order the player found them. */
  foundWords: string[];
}

export function startProgress(): AnagramProgress {
  return { foundWords: [] };
}

/** A play has started once a word has been found; until then there is nothing to save. */
export function hasStarted(progress: AnagramProgress): boolean {
  return progress.foundWords.length > 0;
}

/** Checks a word and, if it is accepted, adds it to the player's found words. */
export function submitWord(
  puzzle: AnagramPuzzle,
  progress: AnagramProgress,
  input: string,
): { check: WordCheck; progress: AnagramProgress } {
  const check = checkWord(puzzle, progress.foundWords, input);
  if (!check.accepted) {
    return { check, progress };
  }
  return { check, progress: { foundWords: [...progress.foundWords, check.word] } };
}

export type ProgressValidation =
  | { valid: true; progress: AnagramProgress }
  | { valid: false; reason: "malformed" }
  | { valid: false; reason: WordRejection; word: string };

/**
 * Re-checks a progress snapshot sent by a client (for example before saving it on the server):
 * every word must be accepted for this puzzle, and no word may appear twice.
 */
export function validateProgress(puzzle: AnagramPuzzle, snapshot: unknown): ProgressValidation {
  if (!isProgressShaped(snapshot)) {
    return { valid: false, reason: "malformed" };
  }
  let progress = startProgress();
  for (const word of snapshot.foundWords) {
    const submission = submitWord(puzzle, progress, word);
    if (!submission.check.accepted) {
      return { valid: false, reason: submission.check.reason, word: submission.check.word };
    }
    progress = submission.progress;
  }
  return { valid: true, progress };
}

function isProgressShaped(snapshot: unknown): snapshot is AnagramProgress {
  if (typeof snapshot !== "object" || snapshot === null || !("foundWords" in snapshot)) return false;
  const { foundWords } = snapshot;
  return Array.isArray(foundWords) && foundWords.every((word) => typeof word === "string");
}

/** True when `next` keeps every word of `saved`, in the same order, and only adds words after them. */
export function extendsProgress(saved: AnagramProgress, next: AnagramProgress): boolean {
  return saved.foundWords.every((word, index) => next.foundWords[index] === word);
}

/**
 * Combines saved progress with progress made elsewhere (another tab or device, or offline) that doesn't extend it:
 * the saved words first, then the other words not found yet, each re-checked with the rules. Found words are a set,
 * so nothing is lost and the result always extends `saved`.
 */
export function mergeProgress(puzzle: AnagramPuzzle, saved: AnagramProgress, other: AnagramProgress): AnagramProgress {
  return other.foundWords.reduce((merged, word) => submitWord(puzzle, merged, word).progress, saved);
}
