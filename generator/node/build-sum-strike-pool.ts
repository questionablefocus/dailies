/**
 * Rebuilds the Sum Strike puzzle pool (`data/sum-strike/pool.txt`) with the solver, and reports its size, how many
 * cells its puzzles strike out, how large their row and column targets are, and how many sweeps of line-by-line
 * deduction they need. Run with `pnpm puzzles:build-sum-strike-pool` after changing the solver or the pool's rules; a
 * test rebuilds the pool and re-solves every committed puzzle.
 */
import { gameBySlug } from "../../games/catalog";
import { targetsOf } from "../../games/sum-strike/puzzle";
import { buildSumStrikePool } from "../sum-strike/build-pool";
import { lineDeductionSweeps } from "../sum-strike/deduce";
import { formatSumStrikePool, SUM_STRIKE_POOL_PATH } from "../sum-strike/pool";
import { writePoolFile } from "./pool-files";

const startedAt = performance.now();
const puzzles = buildSumStrikePool();
writePoolFile(SUM_STRIKE_POOL_PATH, formatSumStrikePool(puzzles), {
  puzzles: puzzles.length,
  game: gameBySlug["sum-strike"].name,
  startedAt,
});

const lineTargets = puzzles
  .flatMap((puzzle) => Object.values(targetsOf(puzzle)).flat())
  .toSorted((first, second) => first - second);
const percentile = (share: number) => lineTargets[Math.floor(share * (lineTargets.length - 1))];
console.log(
  `Struck cells: ${countsOf(puzzles.map((puzzle) => puzzle.solution.flat().filter((keep) => !keep).length))}`,
);
console.log(
  `Row and column targets: median ${percentile(0.5)}, 10% at most ${percentile(0.1)}, 90% at most ${percentile(0.9)}, largest ${lineTargets.at(-1)}`,
);
console.log(`Deduction sweeps: ${countsOf(puzzles.flatMap((puzzle) => lineDeductionSweeps(puzzle) ?? []))}`);

/** "value: how many" for each value, smallest first. */
function countsOf(values: readonly number[]): string {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .toSorted(([first], [second]) => first - second)
    .map(([value, count]) => `${value}: ${count}`)
    .join(", ");
}
