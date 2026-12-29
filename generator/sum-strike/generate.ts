import type { SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { pickUnused } from "../seeded-random";
import type { SumStrikePool } from "./pool";

/** sum-strike@1 picks from the precomputed pool. */
export const SUM_STRIKE_GENERATOR_VERSION = "sum-strike@1";

/** Picks an unused puzzle from the pool, at random from the puzzle's seed. */
export function generateSumStrikePuzzle(
  seed: string,
  pool: SumStrikePool,
  usedRepeatKeys: ReadonlySet<string>,
): SumStrikePuzzle {
  const repeatKey = pickUnused(seed, pool.repeatKeys, usedRepeatKeys);
  const puzzle = repeatKey === undefined ? undefined : pool.puzzleFor(repeatKey);
  if (!puzzle) throw new Error("Every Strikeout puzzle in the pool has been used");
  return puzzle;
}
