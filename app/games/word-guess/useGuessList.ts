import { useCallback, useEffect, useRef, useState } from "react";

import type { IsValidGuess } from "../../../games/word-guess/game";
import { parseWordList } from "../../../generator/words/word-lists";
import { importOrReloadOnce } from "../../play/import-chunk";

/** The Guesswork valid-guess list, while it loads in the browser. */
export type GuessList =
  | { status: "loading" }
  | { status: "ready"; isValidGuess: IsValidGuess }
  | { status: "unavailable" };

let loadingGuesses: Promise<ReadonlySet<string>> | undefined;

/**
 * Loads the valid-guess list (about 11,000 words) as its own code-split chunk, once per page, so it isn't in every
 * page's JavaScript and doesn't hold up the board. A failed load is forgotten, so it can be tried again; a chunk
 * missing after a deploy reloads the page once via `importOrReloadOnce`.
 */
function loadGuesses(): Promise<ReadonlySet<string>> {
  loadingGuesses ??= importOrReloadOnce(
    () => import("../../../data/words/word-guess-guesses.txt?raw"),
    "word-guess-guesses",
  )
    .then(({ default: text }) => new Set(parseWordList(text)))
    .catch((error: unknown) => {
      loadingGuesses = undefined;
      throw error;
    });
  return loadingGuesses;
}

/**
 * The valid-guess list, loaded once `needed` (while the game is in progress). If it can't be loaded, it's tried
 * again when the browser comes back online, or when `retry` is called.
 */
export function useGuessList(needed: boolean): { guessList: GuessList; retry: () => void } {
  const [guessList, setGuessList] = useState<GuessList>({ status: "loading" });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(() => {
    loadGuesses().then(
      (guesses) => {
        if (mounted.current) setGuessList({ status: "ready", isValidGuess: (word) => guesses.has(word) });
      },
      () => {
        if (mounted.current) setGuessList({ status: "unavailable" });
      },
    );
  }, []);

  const retry = useCallback(() => {
    setGuessList({ status: "loading" });
    load();
  }, [load]);

  useEffect(() => {
    if (needed) load();
  }, [needed, load]);

  const isUnavailable = guessList.status === "unavailable";
  useEffect(() => {
    if (!isUnavailable) return undefined;
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [isUnavailable, retry]);

  return { guessList, retry };
}
