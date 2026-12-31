import { gameBySlug } from "../../games/catalog";
import { sizeOn } from "../../games/number-cross/puzzle";
import { createPoolMaker } from "../puzzle-pool";
import { NUMBER_CROSS_POOL_PATH, readNumberCrossPool } from "./pool";
import { validateNumberCrossPuzzleFromPool } from "./validate";

const GAME_NAME = gameBySlug["number-cross"].name;

export const NUMBER_CROSS_GENERATOR_VERSION = "number-cross@1";

/**
 * Number Cross's maker: a seeded pick from the pool's puzzles of the day's size (`sizeOn`) not used yet. The pool is
 * read the first time it's needed.
 */
export const createNumberCrossMaker = createPoolMaker({
  generatorVersion: NUMBER_CROSS_GENERATOR_VERSION,
  gameName: GAME_NAME,
  poolPath: NUMBER_CROSS_POOL_PATH,
  readPool: readNumberCrossPool,
  choicesOn: (pool, date) => {
    const size = sizeOn(date);
    return { repeatKeys: pool.repeatKeysOf(size), name: `${size} ${GAME_NAME}` };
  },
  validate: validateNumberCrossPuzzleFromPool,
});
