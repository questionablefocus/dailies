import { isRecord } from "../parse";
import { MIN_WORD_LENGTH, type AnagramPuzzle } from "./puzzle";
import { checkWord, normaliseWord, type WordCheck, type WordRejection } from "./word-check";

/** A player's progress on one puzzle. Stored as JSON in `plays.progress`. */
export interface AnagramProgress {
  /** Accepted words, normalised, in the order the player found them. */
  readonly foundWords: readonly string[];
}

/** Raw input length cap before normalising, to keep untrusted snapshots inside the Workers CPU budget. */
const MAX_RAW_WORD_LENGTH = 64;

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
 * Replays a progress snapshot word by word, saying why it was refused if it was: every word must be accepted for this
 * puzzle, and no word may appear twice.
 */
export function replayProgress(puzzle: AnagramPuzzle, snapshot: unknown): ProgressValidation {
  if (!isProgressShaped(puzzle, snapshot)) {
    return { valid: false, reason: "malformed" };
  }
  const allowedLetters = new Set(puzzle.letters);
  const validWords = new Set(puzzle.words);
  const seen = new Set<string>();
  const foundWords: string[] = [];
  for (const raw of snapshot.foundWords) {
    const word = normaliseWord(raw);
    if (word.length < MIN_WORD_LENGTH) return { valid: false, reason: "too_short", word };
    if (![...word].every((letter) => allowedLetters.has(letter))) {
      return { valid: false, reason: "letters_not_in_puzzle", word };
    }
    if (!validWords.has(word)) return { valid: false, reason: "not_in_word_list", word };
    if (seen.has(word)) return { valid: false, reason: "already_found", word };
    seen.add(word);
    foundWords.push(word);
  }
  return { valid: true, progress: { foundWords } };
}

function isProgressShaped(puzzle: AnagramPuzzle, snapshot: unknown): snapshot is AnagramProgress {
  if (!isRecord(snapshot)) return false;
  const { foundWords } = snapshot;
  return (
    Array.isArray(foundWords) &&
    foundWords.length <= puzzle.words.length &&
    foundWords.every((word) => typeof word === "string" && word.length <= MAX_RAW_WORD_LENGTH)
  );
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
  const allowedLetters = new Set(puzzle.letters);
  const validWords = new Set(puzzle.words);
  const seen = new Set(saved.foundWords);
  const added: string[] = [];
  for (const raw of other.foundWords) {
    if (raw.length > MAX_RAW_WORD_LENGTH) continue;
    const word = normaliseWord(raw);
    if (
      word.length >= MIN_WORD_LENGTH &&
      [...word].every((letter) => allowedLetters.has(letter)) &&
      validWords.has(word) &&
      !seen.has(word)
    ) {
      seen.add(word);
      added.push(word);
    }
  }
  return added.length === 0 ? saved : { foundWords: [...saved.foundWords, ...added] };
}
