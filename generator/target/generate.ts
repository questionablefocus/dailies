import type { TargetPuzzle } from "../../games/target/puzzle";
import { createSeededRandom } from "../seeded-random";
import type { TargetPool } from "./pool";

export const TARGET_GENERATOR_VERSION = "target-pool-v1";

/**
 * Picks an unused puzzle from the pool, at random from the seed. Undefined once every pool puzzle has been used.
 * (Once the shared `pickUnused` from the free-plan work lands, this is that over `pool.repeatKeys`.)
 */
export function generateTargetPuzzle(
  seed: string,
  pool: TargetPool,
  usedRepeatKeys: ReadonlySet<string>,
): TargetPuzzle | undefined {
  const unused = pool.repeatKeys.filter((repeatKey) => !usedRepeatKeys.has(repeatKey));
  const picked = unused[Math.floor(createSeededRandom(seed)() * unused.length)];
  return picked === undefined ? undefined : pool.puzzleFor(picked);
}
