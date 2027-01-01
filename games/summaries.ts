import * as wordsmith from "./anagram/summary";
import type { GameSlug } from "./catalog";
import * as numberCross from "./number-cross/summary";
import type { OutcomeOf } from "./rules";
import * as sudoku from "./sudoku/summary";
import * as sumStrike from "./sum-strike/summary";
import * as target from "./target/summary";
import * as guesswork from "./word-guess/summary";

/**
 * How friends see a game's finished play: the part of its outcome the summary reads, which is all the server sends
 * friends of it, and the summary of that part ("Solved in 4"). Both are only asked of a finished play.
 */
export interface GameSummary<Outcome, FriendsOutcome> {
  // Properties, not methods, so their parameters are checked strictly: a summary must take what friends get.
  outcomeForFriends: (outcome: Outcome) => FriendsOutcome;
  summarizeOutcome: (outcome: FriendsOutcome) => string;
}

/** Every game's summary, by slug, from its `games/<game>/summary.ts`. Adding a game adds its summary here. */
const summariesBySlug = {
  "word-guess": guesswork,
  anagram: wordsmith,
  target,
  "sum-strike": sumStrike,
  sudoku,
  "number-cross": numberCross,
} satisfies Record<GameSlug, unknown>;

/** What friends get of a finished play of a game. */
export type FriendsOutcomeOf<G extends GameSlug> = ReturnType<(typeof summariesBySlug)[G]["outcomeForFriends"]>;

/**
 * Every game's summary by slug, checked against `GameSummary`. Indexed with a generic slug, it gives the summary typed
 * for that slug's game.
 */
export const gameSummaries: { [G in GameSlug]: GameSummary<OutcomeOf<G>, FriendsOutcomeOf<G>> } = summariesBySlug;
