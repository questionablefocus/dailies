import { gameBySlug } from "../../games/catalog";
import { createPoolMaker } from "../puzzle-pool";
import { readTargetPool, TARGET_POOL_PATH } from "./pool";
import { validateTargetPuzzleFromPool } from "./validate";

/** target@1 picks from the precomputed pool. */
export const TARGET_GENERATOR_VERSION = "target@1";

/** Target's maker: a seeded pick from the pool's puzzles not used yet. The pool is read the first time it's needed. */
export const createTargetMaker = createPoolMaker({
  generatorVersion: TARGET_GENERATOR_VERSION,
  gameName: gameBySlug.target.name,
  poolPath: TARGET_POOL_PATH,
  readPool: readTargetPool,
  validate: validateTargetPuzzleFromPool,
});
