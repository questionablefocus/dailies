import { wordsmithRules } from "./anagram";
import type { GameRules } from "./game-rules";
import { guessworkRules } from "./word-guess";

export type GameSlug = "word-guess" | "anagram";

/** Each game's rules, as its own `games/<game>/index.ts` types them. */
const rulesBySlug = {
  "word-guess": guessworkRules,
  anagram: wordsmithRules,
};

type RulesBySlug = typeof rulesBySlug;

/** A game's puzzle definition, as its rules parse it. */
export type PuzzleOf<G extends GameSlug> = NonNullable<ReturnType<RulesBySlug[G]["parsePuzzle"]>>;
/** A player's progress on one of a game's puzzles. */
export type ProgressOf<G extends GameSlug> = ReturnType<RulesBySlug[G]["startProgress"]>;
/** How a play of one of a game's puzzles stands, as stored with the play. */
export type OutcomeOf<G extends GameSlug> = ReturnType<RulesBySlug[G]["outcomeOf"]>;

/** A game's rules, typed for that game. */
export type RulesOf<G extends GameSlug> = GameRules<PuzzleOf<G>, ProgressOf<G>, OutcomeOf<G>>;

/** Every game's rules by slug. Indexed with a generic slug, it gives rules typed for that slug's game. */
export const gameRules: { [G in GameSlug]: RulesOf<G> } = rulesBySlug;

export interface Game {
  slug: GameSlug;
  name: string;
  tagline: string;
  /** The date puzzle #1 is the daily, as `YYYY-MM-DD`. */
  firstPuzzleDate: string;
  /**
   * The game's rules, for code that handles every game alike. Their types are erased to `unknown` here, the one place
   * that happens: each catalog entry holds its own game's rules, so what one rule returns is always fit for the others.
   */
  rules: GameRules<unknown, unknown, unknown>;
}

/** Every game, by slug. Adding a game is a `games/<game>/` folder and an entry here. */
export const gameBySlug: { [G in GameSlug]: Game & { slug: G } } = {
  "word-guess": {
    slug: "word-guess",
    name: "Guesswork",
    tagline: "Find the hidden five-letter word in six guesses.",
    firstPuzzleDate: "2026-12-28",
    rules: gameRules["word-guess"],
  },
  anagram: {
    slug: "anagram",
    name: "Wordsmith",
    tagline: "Make as many words as you can from seven letters.",
    firstPuzzleDate: "2026-12-28",
    rules: gameRules.anagram,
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
