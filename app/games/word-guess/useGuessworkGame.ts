import { useEffect, useEffectEvent, useState } from "react";

import { keyboardState } from "../../../games/word-guess/evaluation";
import { gameStatus, type GuessRejection, submitGuess, type WordGuessProgress } from "../../../games/word-guess/game";
import { WORD_LENGTH, type WordGuessPuzzle } from "../../../games/word-guess/puzzle";
import { TILE_REVEAL_DURATION_MS, TILE_REVEAL_STAGGER_MS } from "./tileStyles";
import type { GuessList } from "./useGuessList";

const REJECTION_MESSAGES: Record<Exclude<GuessRejection, "game_over">, string> = {
  wrong_length: "Not enough letters",
  not_a_word: "Not in word list",
};

const GUESS_LIST_MESSAGES: Record<Exclude<GuessList["status"], "ready">, string> = {
  loading: "Loading the word list…",
  unavailable: "Couldn't load the word list. Check your connection",
};

const REJECTION_MESSAGE_VISIBLE_MS = 1500;
const FULL_ROW_REVEAL_MS = (WORD_LENGTH - 1) * TILE_REVEAL_STAGGER_MS + TILE_REVEAL_DURATION_MS;

interface Rejection {
  message: string;
  count: number;
}

export interface GuessworkGameOptions {
  puzzle: WordGuessPuzzle;
  /** The player's guesses, owned by the page (which saves them). */
  progress: WordGuessProgress;
  /** Called with the new progress after every accepted guess. */
  onProgress: (progress: WordGuessProgress) => void;
  guessList: GuessList;
}

/**
 * Game state for one Guesswork puzzle: the guess being typed, rejections and the reveal. Every rule decision is
 * delegated to `games/word-guess`.
 */
export function useGuessworkGame({ puzzle, progress, onProgress, guessList }: GuessworkGameOptions) {
  const [currentGuess, setCurrentGuess] = useState("");
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const [revealingRowIndex, setRevealingRowIndex] = useState<number | null>(null);

  const status = gameStatus(puzzle, progress);
  const isRevealing = revealingRowIndex !== null;
  const revealedGuesses = isRevealing ? progress.guesses.slice(0, -1) : progress.guesses;

  useClearAfter(rejection, REJECTION_MESSAGE_VISIBLE_MS, () => setRejection(null));
  useClearAfter(revealingRowIndex, FULL_ROW_REVEAL_MS, () => setRevealingRowIndex(null));

  function pressKey(key: string) {
    if (status !== "in_progress") return;
    if (key === "Enter") submitCurrentGuess();
    else if (key === "Backspace") setCurrentGuess((guess) => guess.slice(0, -1));
    else if (/^[a-z]$/i.test(key)) {
      setCurrentGuess((guess) => (guess.length < WORD_LENGTH ? guess + key.toLowerCase() : guess));
    }
  }

  function submitCurrentGuess() {
    if (guessList.status !== "ready" && currentGuess.length === WORD_LENGTH) {
      rejectGuess(GUESS_LIST_MESSAGES[guessList.status]);
      if (guessList.status === "unavailable") guessList.retry();
      return;
    }
    const isValidGuess = guessList.status === "ready" ? guessList.isValidGuess : () => false;
    const result = submitGuess(puzzle, progress, currentGuess, isValidGuess);
    if (!result.accepted) {
      if (result.reason !== "game_over") rejectGuess(REJECTION_MESSAGES[result.reason]);
      return;
    }
    setCurrentGuess("");
    setRejection(null);
    setRevealingRowIndex(prefersReducedMotion() ? null : result.progress.guesses.length - 1);
    onProgress(result.progress);
  }

  function rejectGuess(message: string) {
    setRejection((previous) => ({ message, count: (previous?.count ?? 0) + 1 }));
  }

  return {
    currentGuess,
    status,
    revealingRowIndex,
    /** Results wait until the last row has finished revealing, so they don't spoil it. */
    isFinished: status !== "in_progress" && !isRevealing,
    letterFeedback: keyboardState(puzzle.answer, revealedGuesses),
    rejectionMessage: rejection?.message ?? "",
    rejectionCount: rejection?.count ?? 0,
    pressKey,
  };
}

/** Calls `clear` once `value` has stayed the same (and not null) for `delayMs`. */
function useClearAfter(value: unknown, delayMs: number, clear: () => void) {
  const onTimeout = useEffectEvent(clear);
  useEffect(() => {
    if (value === null) return;
    const timer = setTimeout(onTimeout, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
