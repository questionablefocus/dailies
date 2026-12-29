import { useEffect, useEffectEvent, useState } from "react";

import { keyboardState } from "../../../games/word-guess/evaluation";
import {
  gameStatus,
  type GuessRejection,
  submitGuess as submitGuessToRules,
  type WordGuessProgress,
} from "../../../games/word-guess/game";
import { WORD_LENGTH, type WordGuessPuzzle } from "../../../games/word-guess/puzzle";
import { TILE_REVEAL_DURATION_MS, TILE_REVEAL_STAGGER_MS } from "./tileStyles";
import { type GuessList, useGuessList } from "./useGuessList";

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
}

/**
 * Game state for one Guesswork puzzle: the guess being typed, rejections and the reveal. Every rule decision is
 * delegated to `games/word-guess`.
 */
export function useGuessworkGame({ puzzle, progress, onProgress }: GuessworkGameOptions) {
  const [currentGuess, setCurrentGuess] = useState("");
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const [revealingRowIndex, setRevealingRowIndex] = useState<number | null>(null);

  const status = gameStatus(puzzle, progress);
  const { guessList, retry: retryLoadingGuessList } = useGuessList(status === "in_progress");
  const isRevealing = revealingRowIndex !== null;
  const revealedGuesses = isRevealing ? progress.guesses.slice(0, -1) : progress.guesses;

  useClearAfter(rejection, REJECTION_MESSAGE_VISIBLE_MS, () => setRejection(null));
  useClearAfter(revealingRowIndex, FULL_ROW_REVEAL_MS, () => setRevealingRowIndex(null));

  /** Adds a letter a–z to the guess being typed, up to five. */
  function typeLetter(letter: string) {
    if (status !== "in_progress") return;
    setCurrentGuess((guess) => (guess.length < WORD_LENGTH ? guess + letter.toLowerCase() : guess));
  }

  function deleteLetter() {
    if (status !== "in_progress") return;
    setCurrentGuess((guess) => guess.slice(0, -1));
  }

  /** Submits the guess being typed: checked by the rules and the word list, then revealed and saved. */
  function submitGuess() {
    if (status !== "in_progress") return;
    if (guessList.status !== "ready") {
      waitForGuessList(guessList.status);
      return;
    }
    const result = submitGuessToRules(puzzle, progress, currentGuess, guessList.isValidGuess);
    if (!result.accepted) {
      if (result.reason !== "game_over") rejectGuess(REJECTION_MESSAGES[result.reason]);
      return;
    }
    setCurrentGuess("");
    setRejection(null);
    setRevealingRowIndex(prefersReducedMotion() ? null : result.progress.guesses.length - 1);
    onProgress(result.progress);
  }

  /** Guesses can't be checked until the word list is in: say so, and try loading it again if it failed. */
  function waitForGuessList(listStatus: Exclude<GuessList["status"], "ready">) {
    rejectGuess(GUESS_LIST_MESSAGES[listStatus]);
    if (listStatus === "unavailable") retryLoadingGuessList();
  }

  function rejectGuess(message: string) {
    setRejection((previous) => ({ message, count: (previous?.count ?? 0) + 1 }));
  }

  return {
    currentGuess,
    revealingRowIndex,
    /** Results wait until the last row has finished revealing, so they don't spoil it. */
    isFinished: status !== "in_progress" && !isRevealing,
    letterFeedback: keyboardState(puzzle.answer, revealedGuesses),
    rejectionMessage: rejection?.message ?? "",
    rejectionCount: rejection?.count ?? 0,
    typeLetter,
    deleteLetter,
    submitGuess,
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
