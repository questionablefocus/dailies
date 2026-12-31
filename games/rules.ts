import { wordsmithRules } from "./anagram";
import type { GameSlug } from "./catalog";
import type { GameRules } from "./game-rules";
import { numberCrossRules } from "./number-cross";
import { sudokuRules } from "./sudoku";
import { sumStrikeRules } from "./sum-strike";
import { targetRules } from "./target";
import { guessworkRules } from "./word-guess";

export type { GameSlug };

/** Every game's rules, by slug, as each `games/<game>/index.ts` types them. Adding a game adds its rules here. */
const rulesBySlug = {
  "word-guess": guessworkRules,
  anagram: wordsmithRules,
  target: targetRules,
  "sum-strike": sumStrikeRules,
  sudoku: sudokuRules,
  "number-cross": numberCrossRules,
} satisfies Record<GameSlug, { game: GameSlug }>;

type RulesBySlug = typeof rulesBySlug;

/** A game's puzzle definition, as its rules parse it. */
export type PuzzleOf<G extends GameSlug> = NonNullable<ReturnType<RulesBySlug[G]["parsePuzzle"]>>;
/** The part of a game's puzzle players get (its `publicDefinition`), which everything the browser calls takes. */
export type PublicPuzzleOf<G extends GameSlug> = ReturnType<RulesBySlug[G]["publicDefinition"]>;
/** A player's progress on one of a game's puzzles. */
export type ProgressOf<G extends GameSlug> = ReturnType<RulesBySlug[G]["startProgress"]>;
/** How a play of one of a game's puzzles stands, as stored with the play. */
export type OutcomeOf<G extends GameSlug> = ReturnType<RulesBySlug[G]["outcomeOf"]>;
/** What a game's `validateProgress` needs from outside the rules, such as Guesswork's valid-guess list. */
export type MoveDepsOf<G extends GameSlug> = Parameters<RulesBySlug[G]["validateProgress"]>[3];

/** A game's rules, typed for that game. */
export type RulesOf<G extends GameSlug> = GameRules<
  PuzzleOf<G>,
  ProgressOf<G>,
  OutcomeOf<G>,
  MoveDepsOf<G>,
  PublicPuzzleOf<G>
>;

/** Every game's rules by slug. Indexed with a generic slug, it gives rules typed for that slug's game. */
export const gameRules: { [G in GameSlug]: RulesOf<G> } = rulesBySlug;

/** What players get of a stored definition, by its game's rules; undefined if the definition doesn't parse. */
export function publicDefinitionFor<G extends GameSlug>(game: G, definition: unknown): PublicPuzzleOf<G> | undefined {
  const rules = gameRules[game];
  const puzzle = rules.parsePuzzle(definition);
  return puzzle === undefined ? undefined : rules.publicDefinition(puzzle);
}

/** A definition's repeat key, by its game's rules; undefined if the definition doesn't parse. */
export function repeatKeyOf<G extends GameSlug>(game: G, definition: unknown): string | undefined {
  const rules = gameRules[game];
  const puzzle = rules.parsePuzzle(definition);
  return puzzle === undefined ? undefined : rules.repeatKeyOf(puzzle);
}
