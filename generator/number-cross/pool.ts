import { type NumberCrossPuzzle, puzzleFromRepeatKey, repeatKeyOf, type Size } from "../../games/number-cross/puzzle";
import { type PuzzlePool, readLinePool } from "../puzzle-pool";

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
  return puzzles.map((puzzle) => `${repeatKeyOf(puzzle)}\n`).join("");
}

/** Each line is its own repeat key, so reading the pool is a split; a line is parsed when its puzzle is asked for. */
export function readNumberCrossPool(poolFile: string): NumberCrossPool {
  const pool = readLinePool(poolFile, {
    keyOfLine: (line) => line,
    parseLine: (_line, repeatKey) => puzzleFromRepeatKey(repeatKey),
  });
  return {
    ...pool,
    repeatKeysOf(size) {
      const sizePrefix = `${size} `;
      return pool.repeatKeys.filter((repeatKey) => repeatKey.startsWith(sizePrefix));
    },
  };
}
