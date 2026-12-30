/**
 * Rebuilds the Number Cross puzzle pool (`data/number-cross/pool.txt`) with the solver, and reports its size and, for
 * each puzzle size, how many equations and blanks its puzzles have and how often each operator is used. It takes a
 * few seconds. Run with `pnpm puzzles:build-number-cross-pool` after changing the generator or the pool's rules; a test
 * rebuilds the pool and re-checks every committed puzzle.
 */
import { equationsOf, GAME_NAME, type NumberCrossPuzzle, SIZES } from "../../games/number-cross/puzzle";
import { buildNumberCrossPool, POOL_SEED, POOL_SIZES } from "../number-cross/build-pool";
import { formatNumberCrossPool, NUMBER_CROSS_POOL_PATH } from "../number-cross/pool";
import { writePoolFile } from "./pool-files";

const startedAt = performance.now();
const puzzles = buildNumberCrossPool(POOL_SIZES, POOL_SEED);
writePoolFile(NUMBER_CROSS_POOL_PATH, formatNumberCrossPool(puzzles), {
  puzzles: puzzles.length,
  game: GAME_NAME,
  startedAt,
});

for (const size of SIZES) {
  const ofSize = puzzles.filter((puzzle) => puzzle.size === size);
  const operators = ofSize.flatMap((puzzle) => equationsOf(puzzle).map((equation) => equation.operator));
  console.log(
    `${size}: ${ofSize.length} puzzles; equations ${countsOf(ofSize.map(equationCount))}; ` +
      `blanks ${countsOf(ofSize.map((puzzle) => puzzle.blanks.length))}; operators ${countsOf(operators)}`,
  );
}

function equationCount(puzzle: NumberCrossPuzzle): number {
  return equationsOf(puzzle).length;
}

/** "value: how many" for each value, in sorted order. */
function countsOf<T extends number | string>(values: readonly T[]): string {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .toSorted(([first], [second]) => (first < second ? -1 : 1))
    .map(([value, count]) => `${value}: ${count}`)
    .join(", ");
}
