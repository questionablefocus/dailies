/**
 * Rebuilds the Strikeout puzzle pool (`data/sum-strike/pool.txt`) with the solver, and reports its size and how many
 * cells its puzzles strike out. Run with `pnpm puzzles:build-sum-strike-pool` after changing the solver or the pool's
 * rules; a test rebuilds the pool and re-solves every committed puzzle.
 */
import { buildSumStrikePool } from "../sum-strike/build-pool";
import { formatSumStrikePool, SUM_STRIKE_POOL_PATH } from "../sum-strike/pool";
import { writePoolFile } from "./pool-files";

const startedAt = performance.now();
const puzzles = buildSumStrikePool();
writePoolFile(SUM_STRIKE_POOL_PATH, formatSumStrikePool(puzzles), {
  puzzles: puzzles.length,
  game: "Strikeout",
  startedAt,
});

const struckCounts = new Map<number, number>();
for (const puzzle of puzzles) {
  const struck = puzzle.solution.flat().filter((keep) => !keep).length;
  struckCounts.set(struck, (struckCounts.get(struck) ?? 0) + 1);
}
console.log(
  `Struck cells: ${[...struckCounts.entries()]
    .toSorted(([first], [second]) => first - second)
    .map(([struck, count]) => `${struck}: ${count}`)
    .join(", ")}`,
);
