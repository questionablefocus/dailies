import { type ComponentType, lazy } from "react";

import type { GameSlug } from "../../games/catalog";
import type { ProgressOf, PublicPuzzleOf } from "../../games/rules";

/** What a game's component gets on its daily puzzle page. */
export interface GameProps<G extends GameSlug> {
  puzzle: PublicPuzzleOf<G>;
  /** Shown in the share text, e.g. "Guesswork #12". */
  puzzleNumber: number;
  /** The puzzle's permalink, shared with the result. */
  puzzleUrl: string;
  /** The player's progress, owned by the page (which saves it). */
  progress: ProgressOf<G>;
  /** Called with the new progress after every move. */
  onProgress: (progress: ProgressOf<G>) => void;
}

type GameComponent<G extends GameSlug> = ComponentType<GameProps<G>>;

/** A game's component, loaded once, as a promise (to load it early) and as a lazy component (to render it). */
interface LoadableGame<G extends GameSlug> {
  load: () => Promise<GameComponent<G>>;
  Component: GameComponent<G>;
}

/**
 * Each game's component, as its own chunk: only a game's daily puzzle page loads it, so other pages, and other games'
 * pages, don't carry every game's code.
 */
const loadableGames: { [G in GameSlug]: LoadableGame<G> } = {
  "word-guess": loadableGame(() => import("./word-guess/GuessworkGame").then((module) => module.GuessworkGame)),
  anagram: loadableGame(() => import("./anagram/WordsmithGame").then((module) => module.WordsmithGame)),
  target: loadableGame(() => import("./target/TargetGame").then((module) => module.TargetGame)),
  "sum-strike": loadableGame(() => import("./sum-strike/SumStrikeGame").then((module) => module.SumStrikeGame)),
  sudoku: loadableGame(() => import("./sudoku/SudokuGame").then((module) => module.SudokuGame)),
  "number-cross": loadableGame(() => import("./number-cross/NumberCrossGame").then((module) => module.NumberCrossGame)),
};

/**
 * Starts loading a game's component: the page's `clientLoader` calls it alongside the server loader, so the game is
 * ready by the time the page renders.
 */
export function loadGameComponent<G extends GameSlug>(game: G): Promise<GameComponent<G>> {
  return loadableGames[game].load();
}

/** A game's component, to render: the one `loadGameComponent` loads, through `React.lazy`. */
export function gameComponent<G extends GameSlug>(game: G): GameComponent<G> {
  return loadableGames[game].Component;
}

/**
 * Loads a component once. `load` forgets a failed load, so the next call (such as the next page's `clientLoader`) tries
 * again. The lazy `Component`, like any `React.lazy`, keeps its failure until the page reloads, which
 * `importOrReloadOnce` does once for a chunk missing after a deploy.
 */
function loadableGame<G extends GameSlug>(importComponent: () => Promise<GameComponent<G>>): LoadableGame<G> {
  let loading: Promise<GameComponent<G>> | undefined;
  const load = () => {
    if (!loading) {
      const attempt = importOrReloadOnce(importComponent);
      attempt.catch(() => {
        if (loading === attempt) loading = undefined;
      });
      loading = attempt;
    }
    return loading;
  };
  return { load, Component: lazy(async () => ({ default: await load() })) };
}

/** Set while the page reloads because a chunk failed to load, so a chunk that's really missing can't loop reloads. */
const RELOADED_FOR_MISSING_CHUNK = "dailies:reloaded-for-missing-chunk";

/**
 * Imports a chunk. A tab left open across a deploy asks for a chunk that no longer exists, so if the import fails while
 * online, the page reloads once to pick up the new build (as React Router does for route modules), rather than showing
 * the error page. If it fails again after that reload, or offline, the error is passed on.
 */
async function importOrReloadOnce<T>(load: () => Promise<T>): Promise<T> {
  try {
    const loaded = await load();
    forgetReload();
    return loaded;
  } catch (error) {
    if (typeof window === "undefined" || !navigator.onLine || !rememberReload()) throw error;
    window.location.reload();
    // The page is going away: never settle, so nothing renders an error in the meantime.
    return new Promise<T>(() => {});
  }
}

/** Notes that the page is reloading for a missing chunk; false if it already did (or storage is unavailable). */
function rememberReload(): boolean {
  try {
    if (sessionStorage.getItem(RELOADED_FOR_MISSING_CHUNK) !== null) return false;
    sessionStorage.setItem(RELOADED_FOR_MISSING_CHUNK, "1");
    return true;
  } catch {
    return false;
  }
}

function forgetReload() {
  try {
    sessionStorage.removeItem(RELOADED_FOR_MISSING_CHUNK);
  } catch {
    // Storage is unavailable, so nothing was remembered.
  }
}
