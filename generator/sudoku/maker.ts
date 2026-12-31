import { gameBySlug } from "../../games/catalog";
import { type Difficulty, difficultyOn } from "../../games/sudoku/puzzle";
import { type DataFiles, loadOnce } from "../data-files";
import { pickFromPool } from "../puzzle-pool";
import type { PuzzleMaker } from "../puzzles";
import { readSudokuPool, type SudokuPool, sudokuPoolPath } from "./pool";
import { validateSudokuPuzzleFromPool } from "./validate";

export const SUDOKU_GENERATOR_VERSION = "sudoku@1";

/**
 * Sudoku's maker: a seeded pick from the day's difficulty shard (`difficultyOn`) not used yet. Each difficulty shard is
 * read lazily on first use, so a publishing run only loads the difficulty it actually needs.
 */
export function createSudokuMaker(files: DataFiles): PuzzleMaker {
  const loadShard = (difficulty: Difficulty) =>
    loadOnce(async () => readSudokuPool(await files.read(sudokuPoolPath(difficulty)), difficulty));
  const pools: Record<Difficulty, () => Promise<SudokuPool>> = {
    medium: loadShard("medium"),
    hard: loadShard("hard"),
    expert: loadShard("expert"),
  };
  return {
    generatorVersion: SUDOKU_GENERATOR_VERSION,
    generate: async (seed, usedRepeatKeys, date) => {
      const difficulty = difficultyOn(date);
      return pickFromPool(seed, await pools[difficulty](), usedRepeatKeys, `${difficulty} ${gameBySlug.sudoku.name}`);
    },
    validate: async (definition, usedRepeatKeys, date) => {
      const difficulty = difficultyOn(date);
      return validateSudokuPuzzleFromPool(definition, { pool: await pools[difficulty](), usedRepeatKeys, date });
    },
  };
}
