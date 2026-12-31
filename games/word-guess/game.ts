import { isIntBetween, isRecord } from "../parse";
import { MAX_GUESSES, WORD_LENGTH, type WordGuessPuzzle } from "./puzzle";

/** A player's progress on a puzzle. Stored as JSON in `plays.progress`. */
export interface WordGuessProgress {
  /** Every accepted guess so far, normalised, in the order they were made. */
  readonly guesses: readonly string[];
}

/** Raw input length cap before normalising, to keep untrusted snapshots inside the Workers CPU budget. */
const MAX_RAW_GUESS_LENGTH = 64;

/** A play's result so far. Stored as JSON in `plays.outcome`. */
export interface WordGuessOutcome {
  solved: boolean;
  guesses: number;
}

export type GameStatus = "in_progress" | "won" | "lost";

export type GuessRejection = "wrong_length" | "not_a_word" | "game_over";

export type SubmitGuessResult =
  | { accepted: true; progress: WordGuessProgress }
  | { accepted: false; reason: GuessRejection };

export type ProgressValidationResult =
  | { valid: true; progress: WordGuessProgress }
  | { valid: false; reason: "malformed" }
  | { valid: false; reason: GuessRejection; guessIndex: number };

/** Decides whether a word may be guessed. Word lists live outside the game rules, so callers supply this. */
export type IsValidGuess = (word: string) => boolean;

export function startProgress(): WordGuessProgress {
  return { guesses: [] };
}

export function normaliseGuess(input: string): string {
  if (input.length > MAX_RAW_GUESS_LENGTH) return "";
  return input.trim().toLowerCase();
}

export function submitGuess(
  puzzle: WordGuessPuzzle,
  progress: WordGuessProgress,
  input: string,
  isValidGuess: IsValidGuess,
): SubmitGuessResult {
  const guess = normaliseGuess(input);

  if (gameStatus(puzzle, progress) !== "in_progress") return { accepted: false, reason: "game_over" };
  if (guess.length !== WORD_LENGTH) return { accepted: false, reason: "wrong_length" };
  if (!isValidGuess(guess)) return { accepted: false, reason: "not_a_word" };

  return { accepted: true, progress: { guesses: [...progress.guesses, guess] } };
}

export function gameStatus(puzzle: WordGuessPuzzle, progress: WordGuessProgress): GameStatus {
  if (progress.guesses.includes(puzzle.answer)) return "won";
  if (progress.guesses.length >= MAX_GUESSES) return "lost";
  return "in_progress";
}

export function outcomeOf(puzzle: WordGuessPuzzle, progress: WordGuessProgress): WordGuessOutcome {
  return { solved: gameStatus(puzzle, progress) === "won", guesses: progress.guesses.length };
}

/** A play is finished once the answer is found or every guess is used. */
export function isFinished(outcome: WordGuessOutcome): boolean {
  return outcome.solved || outcome.guesses >= MAX_GUESSES;
}

/** An outcome stored with a play, if it has the shape of a Guesswork outcome. */
export function parseOutcome(stored: unknown): WordGuessOutcome | undefined {
  if (!isRecord(stored)) return undefined;
  const { solved, guesses } = stored;
  if (typeof solved !== "boolean" || !isIntBetween(guesses, 0, MAX_GUESSES) || (solved && guesses === 0)) {
    return undefined;
  }
  return { solved, guesses };
}

/** A play has started once a guess has been made; until then there is nothing to save. */
export function hasStarted(progress: WordGuessProgress): boolean {
  return progress.guesses.length > 0;
}

/** True when `next` keeps every saved guess, in order, and only adds guesses after them. */
export function extendsProgress(saved: WordGuessProgress, next: WordGuessProgress): boolean {
  return saved.guesses.every((guess, index) => next.guesses[index] === guess);
}

/**
 * Replays every guess of a progress snapshot through the rules, saying why it was refused if it was.
 * On success, returns the progress as the rules would have recorded it (normalised guesses).
 */
export function replayProgress(
  puzzle: WordGuessPuzzle,
  snapshot: unknown,
  isValidGuess: (word: string, guessIndex: number) => boolean,
): ProgressValidationResult {
  if (!isProgressShaped(snapshot)) return { valid: false, reason: "malformed" };

  let progress = startProgress();
  for (const [guessIndex, guess] of snapshot.guesses.entries()) {
    const result = submitGuess(puzzle, progress, guess, (word) => isValidGuess(word, guessIndex));
    if (!result.accepted) return { valid: false, reason: result.reason, guessIndex };
    progress = result.progress;
  }
  return { valid: true, progress };
}

function isProgressShaped(value: unknown): value is WordGuessProgress {
  if (!isRecord(value)) return false;
  const { guesses } = value;
  return (
    Array.isArray(guesses) &&
    guesses.length <= MAX_GUESSES + 1 &&
    guesses.every((guess) => typeof guess === "string" && guess.length <= MAX_RAW_GUESS_LENGTH)
  );
}
