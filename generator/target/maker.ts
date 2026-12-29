import type { DataFiles } from "../data-files";
import { loadOnce } from "../data-files";
import type { PuzzleMaker } from "../puzzles";
import { generateTargetPuzzle, TARGET_GENERATOR_VERSION } from "./generate";
import { readTargetPool, TARGET_POOL_PATH } from "./pool";
import { validateTargetPuzzleFromPool } from "./validate";

/** Target's maker: a seeded pick from the pool's puzzles not used yet. The pool is read the first time it's needed. */
export function createTargetMaker(files: DataFiles): PuzzleMaker {
  const pool = loadOnce(async () => readTargetPool(await files.read(TARGET_POOL_PATH)));
  return {
    generatorVersion: TARGET_GENERATOR_VERSION,
    generate: async (seed, usedRepeatKeys) => generateTargetPuzzle(seed, await pool(), usedRepeatKeys),
    validate: async (definition, usedRepeatKeys) =>
      validateTargetPuzzleFromPool(definition, { pool: await pool(), usedRepeatKeys }),
  };
}
