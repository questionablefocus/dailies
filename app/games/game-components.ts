import { type ComponentType, lazy } from "react";

import type { GameSlug } from "../../games/catalog";
import { importOrReloadOnce } from "../play/import-chunk";
import type { GameProps } from "./game-ui";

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
  "word-guess": loadableGame("word-guess", () =>
    import("./word-guess/GuessworkGame").then((module) => module.GuessworkGame),
  ),
  anagram: loadableGame("anagram", () => import("./anagram/WordsmithGame").then((module) => module.WordsmithGame)),
  target: loadableGame("target", () => import("./target/TargetGame").then((module) => module.TargetGame)),
  "sum-strike": loadableGame("sum-strike", () =>
    import("./sum-strike/SumStrikeGame").then((module) => module.SumStrikeGame),
  ),
  sudoku: loadableGame("sudoku", () => import("./sudoku/SudokuGame").then((module) => module.SudokuGame)),
  "number-cross": loadableGame("number-cross", () =>
    import("./number-cross/NumberCrossGame").then((module) => module.NumberCrossGame),
  ),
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
function loadableGame<G extends GameSlug>(game: G, importComponent: () => Promise<GameComponent<G>>): LoadableGame<G> {
  let loading: Promise<GameComponent<G>> | undefined;
  const load = () => {
    if (!loading) {
      const attempt = importOrReloadOnce(importComponent, `game:${game}`);
      attempt.catch(() => {
        if (loading === attempt) loading = undefined;
      });
      loading = attempt;
    }
    return loading;
  };
  return { load, Component: lazy(async () => ({ default: await load() })) };
}
