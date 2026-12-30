import { gameBySlug } from "../../games/catalog";
import { createPoolMaker } from "../puzzle-pool";
import { readSumStrikePool, SUM_STRIKE_POOL_PATH } from "./pool";
import { validateSumStrikePuzzleFromPool } from "./validate";

/** sum-strike@1 picked from the first pool (15–21 struck cells); sum-strike@2 picks from the easier pool (smaller sums). */
export const SUM_STRIKE_GENERATOR_VERSION = "sum-strike@2";

/** Sum Strike's maker: a seeded pick from the pool's puzzles not used yet. The pool is read the first time it's needed. */
export const createSumStrikeMaker = createPoolMaker({
  generatorVersion: SUM_STRIKE_GENERATOR_VERSION,
  gameName: gameBySlug["sum-strike"].name,
  poolPath: SUM_STRIKE_POOL_PATH,
  readPool: readSumStrikePool,
  validate: validateSumStrikePuzzleFromPool,
});
