/**
 * Rebuilds the Strikeout puzzle pool (`data/sum-strike/pool.txt`) with the solver, and reports its size and how many
 * cells its puzzles strike out. Run with `pnpm puzzles:build-sum-strike-pool` after changing the solver or the pool's
 * rules; a test re-solves every committed puzzle.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import { buildSumStrikePool } from "../sum-strike/build-pool";
import { formatSumStrikePool, SUM_STRIKE_POOL_PATH } from "../sum-strike/pool";

const startedAt = performance.now();
const puzzles = buildSumStrikePool();
const seconds = (performance.now() - startedAt) / 1000;
const poolFile = formatSumStrikePool(puzzles);
writeFileSync(join(import.meta.dirname, "..", "..", "data", SUM_STRIKE_POOL_PATH), poolFile);

const struckCounts = new Map<number, number>();
for (const puzzle of puzzles) {
  const struck = puzzle.solution.flat().filter((keep) => !keep).length;
  struckCounts.set(struck, (struckCounts.get(struck) ?? 0) + 1);
}
const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`;
console.log(`Wrote ${puzzles.length} Strikeout puzzles to data/${SUM_STRIKE_POOL_PATH} in ${seconds.toFixed(1)} s`);
console.log(`Size: ${kilobytes(Buffer.byteLength(poolFile))} raw, ${kilobytes(gzipSync(poolFile).length)} gzipped`);
console.log(
  `Struck cells: ${[...struckCounts.entries()]
    .toSorted(([first], [second]) => first - second)
    .map(([struck, count]) => `${struck}: ${count}`)
    .join(", ")}`,
);
