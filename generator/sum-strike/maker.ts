import type { DataFiles } from "../data-files";
import { loadOnce } from "../data-files";
import type { PuzzleMaker } from "../puzzles";
import { generateSumStrikePuzzle, SUM_STRIKE_GENERATOR_VERSION } from "./generate";
import { readSumStrikePool, SUM_STRIKE_POOL_PATH } from "./pool";
import { validateSumStrikePuzzleFromPool } from "./validate";

/** Strikeout's maker: a seeded pick from the pool's puzzles not used yet. The pool is read the first time it's needed. */
export function createSumStrikeMaker(files: DataFiles): PuzzleMaker {
  const pool = loadOnce(async () => readSumStrikePool(await files.read(SUM_STRIKE_POOL_PATH)));
  return {
    generatorVersion: SUM_STRIKE_GENERATOR_VERSION,
    generate: async (seed, usedRepeatKeys) => generateSumStrikePuzzle(seed, await pool(), usedRepeatKeys),
    validate: async (definition, usedRepeatKeys) =>
      validateSumStrikePuzzleFromPool(definition, { pool: await pool(), usedRepeatKeys }),
  };
}
