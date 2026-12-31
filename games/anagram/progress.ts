import { isRecord } from "../parse";
import type { AnagramPuzzle } from "./puzzle";
import { checkWord, type WordCheck, type WordKind, type WordRejection } from "./word-check";

/** A player's progress on one puzzle. Stored as JSON in `plays.progress`. */
export interface AnagramProgress {
  /** Accepted words that score, normalised, in the order the player found them. */
  readonly foundWords: readonly string[];
  /** The puzzle's bonus words the player has found, normalised, in the order found. They never score. */
  readonly bonusWords: readonly string[];
}

/** Progress as a browser sends or a play stored it, before it's checked: from before bonus words, it has none. */
type SubmittedProgress = { foundWords: readonly string[]; bonusWords?: readonly string[] };

/** Raw input length cap before normalising, to keep untrusted snapshots inside the Workers CPU budget. */
const MAX_RAW_WORD_LENGTH = 64;

export function startProgress(): AnagramProgress {
  return { foundWords: [], bonusWords: [] };
}

/**
 * A play has started once a word has been found, scoring or bonus; until then there is nothing to save. A bonus word
 * alone counts, so it's saved: the server refusing that first save would make the browser drop it.
 */
export function hasStarted(progress: AnagramProgress): boolean {
  return progress.foundWords.length > 0 || progress.bonusWords.length > 0;
}

/** Checks a word and, if it is accepted, adds it to the player's found words or, for a bonus word, bonus words. */
export function submitWord(
  puzzle: AnagramPuzzle,
  progress: AnagramProgress,
  input: string,
): { check: WordCheck; progress: AnagramProgress } {
  const check = checkWord(puzzle, progress, input);
  if (!check.accepted) return { check, progress };
  const next =
    check.kind === "bonus"
      ? { ...progress, bonusWords: [...progress.bonusWords, check.word] }
      : { ...progress, foundWords: [...progress.foundWords, check.word] };
  return { check, progress: next };
}

export type ProgressValidation =
  | { valid: true; progress: AnagramProgress }
  | { valid: false; reason: "malformed" }
  | { valid: false; reason: WordRejection; word: string };

/**
 * Replays progress, submitted or saved, word by word with the rules, saying why it was refused if it was: every found
 * word must be accepted as a scoring word, in order, so none appears twice. A bonus word is kept only if the puzzle
 * still accepts it as a bonus word; any other is dropped rather than refusing the play, so taking a word off a puzzle's
 * bonus list can't break the plays that found it, or a tab still holding the old puzzle. A bonus word saved among the
 * found words is refused, so it can't score. Progress from before bonus words has none.
 */
export function replayProgress(puzzle: AnagramPuzzle, snapshot: unknown): ProgressValidation {
  if (!isProgressShaped(puzzle, snapshot)) return { valid: false, reason: "malformed" };
  let progress = startProgress();
  for (const [words, expectedKind] of wordsByKind(snapshot)) {
    for (const raw of words) {
      const submission = submitWord(puzzle, progress, raw);
      const { check } = submission;
      if (check.accepted && check.kind === expectedKind) {
        progress = submission.progress;
      } else if (expectedKind === "scoring") {
        return { valid: false, reason: check.accepted ? "not_in_word_list" : check.reason, word: check.word };
      }
    }
  }
  return { valid: true, progress };
}

/**
 * The most bonus words progress may hold, well above any puzzle's (the pool's largest has 113). It doesn't depend on
 * the puzzle, so taking bonus words off a puzzle can never make saved progress too long to read.
 */
const MAX_BONUS_WORDS = 200;

/**
 * Snapshots from before bonus words have only `foundWords`. Each list is checked for its type and capped on its own,
 * which keeps an untrusted snapshot inside the Workers CPU budget.
 */
function isProgressShaped(puzzle: AnagramPuzzle, snapshot: unknown): snapshot is SubmittedProgress {
  if (!isRecord(snapshot)) return false;
  const { foundWords, bonusWords = [] } = snapshot;
  return (
    isRawWordList(foundWords) &&
    isRawWordList(bonusWords) &&
    foundWords.length <= puzzle.words.length &&
    bonusWords.length <= MAX_BONUS_WORDS
  );
}

function isRawWordList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((word) => typeof word === "string" && word.length <= MAX_RAW_WORD_LENGTH);
}

/** True when `next` keeps every word of `saved`, scoring and bonus, in the same order, and only adds words after them. */
export function extendsProgress(saved: AnagramProgress, next: AnagramProgress): boolean {
  return (
    saved.foundWords.every((word, index) => next.foundWords[index] === word) &&
    saved.bonusWords.every((word, index) => next.bonusWords[index] === word)
  );
}

/**
 * Combines saved progress with progress made elsewhere (another tab or device, or offline) that doesn't extend it:
 * the saved words first, then each of the other words the rules accept, of the kind it was found as. Found words are
 * a set, so nothing is lost and the result always extends `saved`.
 */
export function mergeProgress(puzzle: AnagramPuzzle, saved: AnagramProgress, other: AnagramProgress): AnagramProgress {
  let merged = saved;
  for (const [words, kind] of wordsByKind(other)) {
    for (const raw of words) {
      if (raw.length > MAX_RAW_WORD_LENGTH) continue;
      const submission = submitWord(puzzle, merged, raw);
      if (submission.check.accepted && submission.check.kind === kind) merged = submission.progress;
    }
  }
  return merged;
}

/** The found words, which score, then the bonus words (none in progress from before bonus words). */
function wordsByKind({ foundWords, bonusWords = [] }: SubmittedProgress): [readonly string[], WordKind][] {
  return [
    [foundWords, "scoring"],
    [bonusWords, "bonus"],
  ];
}
