import { chooseGoalWords } from "../../games/anagram/goal-words";
import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { pickUnused } from "../seeded-random";
import type { AnagramPool } from "./pool";

/**
 * anagram@1 searched the dictionary for each puzzle; anagram@2 picks from the precomputed pool; anagram@3 also stores
 * the puzzle's goal words, chosen by `chooseGoalWords`.
 */
export const ANAGRAM_GENERATOR_VERSION = "anagram@3";

/** Picks an unused letter set from the pool, at random from the puzzle's seed, with its goal words. */
export async function generateAnagramPuzzle(
  seed: string,
  pool: AnagramPool,
  usedLetterSets: ReadonlySet<string>,
): Promise<AnagramPuzzle> {
  const letterSet = pickUnused(seed, pool.letterSets, usedLetterSets);
  const puzzle = letterSet === undefined ? undefined : await pool.puzzleFor(letterSet);
  if (!puzzle) throw new Error("Every Wordsmith letter set in the pool has been used");
  return { ...puzzle, goalWords: chooseGoalWords(puzzle) };
}
