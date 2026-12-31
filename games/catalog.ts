import type { GameSlug } from "./rules";

/** Every game's slug, as used in URLs, the API and stored rows (the keys of `games/rules.ts`); import it from here. */
export type { GameSlug };

export interface Game {
  slug: GameSlug;
  name: string;
  tagline: string;
  /** The date puzzle #1 is the daily, as `YYYY-MM-DD`. */
  firstPuzzleDate: string;
}

/** Every game's name and dates, by slug. Each game's rules are in `games/rules.ts`. */
export const gameBySlug: { [G in GameSlug]: Game & { slug: G } } = {
  "word-guess": {
    slug: "word-guess",
    name: "Guesswork",
    tagline: "Find the hidden five-letter word in six guesses.",
    firstPuzzleDate: "2026-12-28",
  },
  anagram: {
    slug: "anagram",
    name: "Wordsmith",
    tagline: "Find seven goal words from seven letters, then keep going.",
    firstPuzzleDate: "2026-12-28",
  },
  target: {
    slug: "target",
    name: "Target",
    tagline: "Combine six numbers to hit a target from 101 to 999.",
    firstPuzzleDate: "2026-12-29",
  },
  "sum-strike": {
    slug: "sum-strike",
    name: "Sum Strike",
    tagline: "Strike out numbers until every row and column hits its target.",
    firstPuzzleDate: "2026-12-29",
  },
  sudoku: {
    slug: "sudoku",
    name: "Sudoku",
    tagline: "Fill the grid so every row, column and box holds 1 to 9.",
    firstPuzzleDate: "2026-12-30",
  },
  "number-cross": {
    slug: "number-cross",
    name: "Number Cross",
    tagline: "Place the missing numbers so every sum in the grid is true.",
    firstPuzzleDate: "2026-12-31",
  },
};

/** Every game, in the order they're shown. */
export const games: readonly Game[] = Object.values(gameBySlug);

/** Looks up a game from an untrusted slug, such as one in a URL. */
export function findGame(slug: string): Game | undefined {
  return games.find((game) => game.slug === slug);
}

/** The game a page's path names, if any. Page paths are case-insensitive: `/Target` is Target. */
export function gameNamedBy(pathSegment: string | undefined): Game | undefined {
  return findGame((pathSegment ?? "").toLowerCase());
}

/** The first day any game had a puzzle, as `YYYY-MM-DD`. */
export function earliestFirstPuzzleDate(): string {
  return games.map((game) => game.firstPuzzleDate).reduce((earliest, date) => (date < earliest ? date : earliest));
}
