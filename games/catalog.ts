export type GameSlug = "word-guess" | "anagram";

export interface Game {
  slug: GameSlug;
  name: string;
  tagline: string;
  /** The date puzzle #1 is the daily, as `YYYY-MM-DD`. */
  firstPuzzleDate: string;
}

export const games: readonly Game[] = [
  {
    slug: "word-guess",
    name: "Guesswork",
    tagline: "Find the hidden five-letter word in six guesses.",
    firstPuzzleDate: "2026-12-28",
  },
  {
    slug: "anagram",
    name: "Wordsmith",
    tagline: "Make as many words as you can from seven letters.",
    firstPuzzleDate: "2026-12-28",
  },
];

export function findGame(slug: string): Game | undefined {
  return games.find((game) => game.slug === slug);
}
