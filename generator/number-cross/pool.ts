import { type NumberCrossPuzzle, puzzleFromRepeatKey, repeatKeyOf, type Size } from "../../games/number-cross/puzzle";
import { formatRepeatKeyPool, type PuzzlePool, readRepeatKeyPool } from "../puzzle-pool";

/** The pool file's path under `data/`. */
export const NUMBER_CROSS_POOL_PATH = "number-cross/pool.txt";

/**
 * Number Cross puzzles worked out ahead of time (`pnpm puzzles:build-number-cross-pool`, see `build-pool.ts`), each
 * proven to have one solution that can be found without guessing. This module is what the Worker needs: reading the
 * pool, never building it.
 */
export interface NumberCrossPool extends PuzzlePool<NumberCrossPuzzle> {
  /** The repeat keys of the pool's puzzles of one size, in pool order. */
  repeatKeysOf(size: Size): readonly string[];
}

/** The pool file: one puzzle per line, written as its repeat key, which holds the whole puzzle and starts with its size. */
export function formatNumberCrossPool(puzzles: readonly NumberCrossPuzzle[]): string {
  return formatRepeatKeyPool(puzzles, repeatKeyOf);
}

/** Reads the pool, and lists each size's repeat keys (a line starts with its size). */
export function readNumberCrossPool(poolFile: string): NumberCrossPool {
  const pool = readRepeatKeyPool(poolFile, puzzleFromRepeatKey);
  return {
    ...pool,
    repeatKeysOf(size) {
      const sizePrefix = `${size} `;
      return pool.repeatKeys.filter((repeatKey) => repeatKey.startsWith(sizePrefix));
    },
  };
}
