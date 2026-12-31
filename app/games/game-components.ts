import { type ComponentType, lazy, type ReactNode } from "react";

import type { GameSlug } from "../../games/catalog";
import { importOrReloadOnce } from "../play/import-chunk";
import type { GameBundle } from "./game-ui";

export type GameBundleRenderer<G extends GameSlug> = ComponentType<{
  children: (bundle: GameBundle<G>) => ReactNode;
}>;

/** A game's lazy bundle, loaded once, as a promise (to load it early) and as a lazy renderer (to use it). */
interface LoadableGame<G extends GameSlug> {
  load: () => Promise<GameBundle<G>>;
  WithBundle: GameBundleRenderer<G>;
}

/**
 * Each game's rules, How to play panel, puzzle stats panel, and game component, as its own chunk: only a game's daily
 * puzzle page loads it, so Home, Archive, Stats, and other games' pages don't carry every game's code.
 */
const loadableGames: { [G in GameSlug]: LoadableGame<G> } = {
  "word-guess": loadableGame("word-guess", () =>
    import("./word-guess/GuessworkGame").then((module) => module.guessworkBundle),
  ),
  anagram: loadableGame("anagram", () => import("./anagram/WordsmithGame").then((module) => module.wordsmithBundle)),
  target: loadableGame("target", () => import("./target/TargetGame").then((module) => module.targetBundle)),
  "sum-strike": loadableGame("sum-strike", () =>
    import("./sum-strike/SumStrikeGame").then((module) => module.sumStrikeBundle),
  ),
  sudoku: loadableGame("sudoku", () => import("./sudoku/SudokuGame").then((module) => module.sudokuBundle)),
  "number-cross": loadableGame("number-cross", () =>
    import("./number-cross/NumberCrossGame").then((module) => module.numberCrossBundle),
  ),
};

/**
 * Starts loading a game's bundle: the page's `clientLoader` calls it alongside the server loader, so the game is ready
 * by the time the page renders.
 */
export function loadGameBundle<G extends GameSlug>(game: G): Promise<GameBundle<G>> {
  return loadableGames[game].load();
}

/** Each game's lazy bundle renderer, by slug (shares `loadGameBundle`'s promise). */
export const gameBundleRenderers: { [G in GameSlug]: GameBundleRenderer<G> } = {
  "word-guess": loadableGames["word-guess"].WithBundle,
  anagram: loadableGames.anagram.WithBundle,
  target: loadableGames.target.WithBundle,
  "sum-strike": loadableGames["sum-strike"].WithBundle,
  sudoku: loadableGames.sudoku.WithBundle,
  "number-cross": loadableGames["number-cross"].WithBundle,
};

/**
 * Loads a bundle once. `load` forgets a failed load, so the next call (such as the next page's `clientLoader`) tries
 * again. The lazy `WithBundle`, like any `React.lazy`, keeps its failure until the page reloads, which
 * `importOrReloadOnce` does once for a chunk missing after a deploy.
 */
function loadableGame<G extends GameSlug>(game: G, importBundle: () => Promise<GameBundle<G>>): LoadableGame<G> {
  let loading: Promise<GameBundle<G>> | undefined;
  const load = () => {
    if (!loading) {
      const attempt = importOrReloadOnce(importBundle, `game:${game}`);
      attempt.catch(() => {
        if (loading === attempt) loading = undefined;
      });
      loading = attempt;
    }
    return loading;
  };
  const WithBundle: GameBundleRenderer<G> = lazy(async () => {
    const bundle = await load();
    return {
      default: function LoadedGameBundle({ children }) {
        return children(bundle);
      },
    };
  });
  return { load, WithBundle };
}
