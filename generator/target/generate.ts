import type { TargetPuzzle } from "../../games/target/puzzle";
import { pickUnused } from "../seeded-random";
import type { TargetPool } from "./pool";

/** target@1 picks from the precomputed pool. */
export const TARGET_GENERATOR_VERSION = "target@1";

/** Picks an unused puzzle from the pool, at random from the puzzle's seed. */
export function generateTargetPuzzle(
  seed: string,
  pool: TargetPool,
  usedRepeatKeys: ReadonlySet<string>,
): TargetPuzzle {
  const repeatKey = pickUnused(seed, pool.repeatKeys, usedRepeatKeys);
  const puzzle = repeatKey === undefined ? undefined : pool.puzzleFor(repeatKey);
  if (!puzzle) throw new Error("Every Target puzzle in the pool has been used");
  return puzzle;
}
