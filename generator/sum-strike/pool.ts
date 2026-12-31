import { puzzleFromRepeatKey, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { formatRepeatKeyPool, type PuzzlePool, readRepeatKeyPool } from "../puzzle-pool";

/** The pool file's path under `data/`. */
export const SUM_STRIKE_POOL_PATH = "sum-strike/pool.txt";

/**
 * Playable Sum Strike puzzles, each with one solution that can be found without guessing, worked out ahead of time
 * (`pnpm puzzles:build-sum-strike-pool`, see `build-pool.ts`). This module is what the Worker needs: reading the pool.
 */
export type SumStrikePool = PuzzlePool<SumStrikePuzzle>;

/** The pool file: one puzzle per line, written as its repeat key, which holds the whole puzzle. */
export function formatSumStrikePool(puzzles: readonly SumStrikePuzzle[]): string {
  return formatRepeatKeyPool(puzzles, repeatKeyOf);
}

/** Each line is its own repeat key, so reading the pool is just a split; a line is parsed when its puzzle is asked for. */
export function readSumStrikePool(poolFile: string): SumStrikePool {
  return readRepeatKeyPool(poolFile, puzzleFromRepeatKey);
}
