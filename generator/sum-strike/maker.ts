import { createPoolMaker } from "../puzzle-pool";
import { readSumStrikePool, SUM_STRIKE_POOL_PATH } from "./pool";
import { validateSumStrikePuzzleFromPool } from "./validate";

/** sum-strike@1 picks from the precomputed pool. */
export const SUM_STRIKE_GENERATOR_VERSION = "sum-strike@1";

/** Strikeout's maker: a seeded pick from the pool's puzzles not used yet. The pool is read the first time it's needed. */
export const createSumStrikeMaker = createPoolMaker({
  generatorVersion: SUM_STRIKE_GENERATOR_VERSION,
  gameName: "Strikeout",
  poolPath: SUM_STRIKE_POOL_PATH,
  readPool: readSumStrikePool,
  validate: validateSumStrikePuzzleFromPool,
});
