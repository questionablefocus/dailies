import { difficultyOn } from "../../games/sudoku/puzzle";
import { createPoolMaker } from "../puzzle-pool";
import { readSudokuPool, SUDOKU_POOL_PATH } from "./pool";
import { validateSudokuPuzzleFromPool } from "./validate";

export const SUDOKU_GENERATOR_VERSION = "sudoku@1";

/**
 * Sudoku's maker: a seeded pick from the pool's puzzles of the day's difficulty (`difficultyOn`) not used yet. The pool
 * is read the first time it's needed.
 */
export const createSudokuMaker = createPoolMaker({
  generatorVersion: SUDOKU_GENERATOR_VERSION,
  gameName: "Sudoku",
  poolPath: SUDOKU_POOL_PATH,
  readPool: readSudokuPool,
  choicesOn: (pool, date) => {
    const difficulty = difficultyOn(date);
    return { repeatKeys: pool.repeatKeysOf(difficulty), name: `${difficulty} Sudoku` };
  },
  validate: validateSudokuPuzzleFromPool,
});
