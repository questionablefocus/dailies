import { puzzleFromRepeatKey, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { type PuzzlePool, readLinePool } from "../puzzle-pool";

/** The pool file's path under `data/`. */
export const SUM_STRIKE_POOL_PATH = "sum-strike/pool.txt";

/**
 * Playable Sum Strike puzzles, each with one solution that can be found without guessing, worked out ahead of time
 * (`pnpm puzzles:build-sum-strike-pool`, see `build-pool.ts`). This module is what the Worker needs: reading the pool.
 */
export type SumStrikePool = PuzzlePool<SumStrikePuzzle>;

/** The pool file: one puzzle per line, written as its repeat key, which holds the whole puzzle. */
export function formatSumStrikePool(puzzles: readonly SumStrikePuzzle[]): string {
  return puzzles.map((puzzle) => `${repeatKeyOf(puzzle)}\n`).join("");
}

/** Each line is its own repeat key, so reading the pool is a split; a line is parsed when its puzzle is asked for. */
export function readSumStrikePool(poolFile: string): SumStrikePool {
  return readLinePool(poolFile, {
    keyOfLine: (line) => line,
    parseLine: (_line, repeatKey) => puzzleFromRepeatKey(repeatKey),
  });
}
