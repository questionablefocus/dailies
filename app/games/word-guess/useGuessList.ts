import { useCallback, useEffect, useState } from "react";

import type { IsValidGuess } from "../../../games/word-guess/game";

/** The Guesswork valid-guess list, while it loads in the browser. */
export type GuessList =
  | { status: "loading" }
  | { status: "ready"; isValidGuess: IsValidGuess }
  | { status: "unavailable"; retry: () => void };

let loadingGuesses: Promise<ReadonlySet<string>> | undefined;

/**
 * Loads the valid-guess list (about 11,000 words) as its own code-split chunk, once per page, so it isn't in every
 * page's JavaScript and doesn't hold up the board. A failed load can be retried.
 */
function loadGuesses(): Promise<ReadonlySet<string>> {
  loadingGuesses ??= import("../../../data/words/word-guess-guesses.txt?raw").then(
    ({ default: text }) => new Set(text.split("\n").filter((word) => word.length > 0)),
  );
  loadingGuesses.catch(() => {
    loadingGuesses = undefined;
  });
  return loadingGuesses;
}

export function useGuessList(): GuessList {
  const [guesses, setGuesses] = useState<ReadonlySet<string> | "loading" | "unavailable">("loading");

  const load = useCallback(() => {
    loadGuesses().then(setGuesses, () => setGuesses("unavailable"));
  }, []);

  useEffect(load, [load]);

  if (guesses === "loading") return { status: "loading" };
  if (guesses === "unavailable") {
    return {
      status: "unavailable",
      retry: () => {
        setGuesses("loading");
        load();
      },
    };
  }
  return { status: "ready", isValidGuess: (word) => guesses.has(word) };
}
