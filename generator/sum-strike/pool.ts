import { GRID_SIZE, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";

/** The pool file's path under `data/`. */
export const SUM_STRIKE_POOL_PATH = "sum-strike/pool.txt";

/**
 * Playable Strikeout puzzles with exactly one solution, worked out ahead of time (`pnpm puzzles:build-sum-strike-pool`,
 * see `build-pool.ts`): publishing picks an unused entry. This module is what the Worker needs: reading the pool, never
 * building it.
 */
export interface SumStrikePool {
  /** Every puzzle's repeat key, in pool order. */
  repeatKeys: readonly string[];
  /** The pool's puzzle with this repeat key, or undefined if it isn't in the pool. Throws if its line is malformed. */
  puzzleFor(repeatKey: string): SumStrikePuzzle | undefined;
}

/**
 * The pool file: one puzzle per line, written as its repeat key, which holds the whole puzzle: the grid's 49 digits
 * row by row, a space, then the solution as 49 characters, 1 kept and 0 struck.
 */
export function formatSumStrikePool(puzzles: readonly SumStrikePuzzle[]): string {
  return puzzles.map((puzzle) => `${repeatKeyOf(puzzle)}\n`).join("");
}

/**
 * Reads the pool file cheaply enough for a publishing run: each line is its own repeat key, so reading is a split,
 * and a line is only parsed, strictly, when its puzzle is asked for. CI parses every line and checks keys don't repeat.
 */
export function readSumStrikePool(poolFile: string): SumStrikePool {
  const repeatKeys = poolFile.split("\n").filter((line) => line.length > 0);
  return {
    repeatKeys,
    puzzleFor(repeatKey) {
      return repeatKeys.includes(repeatKey) ? puzzleFromRepeatKey(repeatKey) : undefined;
    },
  };
}

const CELL_COUNT = GRID_SIZE * GRID_SIZE;
const POOL_LINE = new RegExp(`^([1-9]{${CELL_COUNT}}) ([01]{${CELL_COUNT}})$`);

/** The puzzle a repeat key spells out. Throws if the key is malformed. */
export function puzzleFromRepeatKey(repeatKey: string): SumStrikePuzzle {
  const match = POOL_LINE.exec(repeatKey);
  if (!match) throw new Error(`The Strikeout pool has a malformed line: "${repeatKey}"`);
  const digits = [...match[1]!].map(Number);
  const keeps = [...match[2]!].map((character) => character === "1");
  return { grid: intoRows(digits), solution: intoRows(keeps) };
}

function intoRows<T>(cells: readonly T[]): T[][] {
  return Array.from({ length: GRID_SIZE }, (_, row) => cells.slice(row * GRID_SIZE, (row + 1) * GRID_SIZE));
}
