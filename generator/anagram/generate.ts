import { chooseGoalWords } from "../../games/anagram/goal-words";
import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { gameBySlug } from "../../games/catalog";
import { pickUnusedOrWarn, PoolExhaustedError } from "../seeded-random";
import type { AnagramPool } from "./pool";

/**
 * anagram@1 searched the dictionary for each puzzle; anagram@2 picks from the precomputed pool; anagram@3 also stores
 * the puzzle's goal words, chosen by `chooseGoalWords`; anagram@4 also stores its bonus words, from the pool.
 */
export const ANAGRAM_GENERATOR_VERSION = "anagram@4";

/** Picks an unused letter set from the pool, at random from the puzzle's seed, with its bonus words and goal words. */
export async function generateAnagramPuzzle(
  seed: string,
  pool: AnagramPool,
  usedLetterSets: ReadonlySet<string>,
): Promise<AnagramPuzzle> {
  const gameName = gameBySlug.anagram.name;
  const letterSet = pickUnusedOrWarn(seed, pool.letterSets, usedLetterSets, gameName);
  const puzzle = letterSet === undefined ? undefined : await pool.puzzleFor(letterSet);
  if (!puzzle) throw new PoolExhaustedError(`Every ${gameName} letter set in the pool has been used`);
  return { ...puzzle, goalWords: chooseGoalWords(puzzle, pool.neverGoalWords, pool.britishSpellings) };
}
