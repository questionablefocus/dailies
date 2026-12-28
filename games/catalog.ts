export type GameSlug = "word-guess" | "anagram";

export interface Game {
  slug: GameSlug;
  name: string;
  tagline: string;
  /** The date puzzle #1 is the daily, as `YYYY-MM-DD`. */
  firstPuzzleDate: string;
}

/** Every game, by slug. */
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
    tagline: "Make as many words as you can from seven letters.",
    firstPuzzleDate: "2026-12-28",
  },
};

/** Every game, in the order they're shown. */
export const games: readonly Game[] = Object.values(gameBySlug);

/** Looks up a game from an untrusted slug, such as one in a URL. */
export function findGame(slug: string): Game | undefined {
  return games.find((game) => game.slug === slug);
}

/** The first day any game had a puzzle, as `YYYY-MM-DD`. */
export function earliestFirstPuzzleDate(): string {
  return games.map((game) => game.firstPuzzleDate).reduce((earliest, date) => (date < earliest ? date : earliest));
}
