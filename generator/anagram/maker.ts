import type { DataFiles } from "../data-files";
import { loadOnce } from "../data-files";
import type { PuzzleMaker } from "../puzzles";
import { ANAGRAM_GENERATOR_VERSION, generateAnagramPuzzle } from "./generate";
import { readAnagramPool } from "./pool";
import { validateAnagramPuzzleFromPool } from "./validate";

/**
 * Wordsmith's maker: a seeded pick from the pool's letter sets not used yet. The pool's index is read the first time
 * it's needed, and each shard the first time one of its puzzles is.
 */
export function createWordsmithMaker(files: DataFiles): PuzzleMaker {
  const pool = loadOnce(() => readAnagramPool(files));
  return {
    generatorVersion: ANAGRAM_GENERATOR_VERSION,
    generate: async (seed, usedLetterSets) => generateAnagramPuzzle(seed, await pool(), usedLetterSets),
    validate: async (definition, usedLetterSets) =>
      validateAnagramPuzzleFromPool(definition, { pool: await pool(), usedLetterSets }),
  };
}
