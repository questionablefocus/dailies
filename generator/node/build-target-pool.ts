/**
 * Rebuilds the Target puzzle pool (`data/target/pool.txt`) with the solver, and reports its size, par distribution and
 * how often deals repeat. Run with `pnpm puzzles:build-target-pool` after changing the solver or the pool's rules; a
 * test re-solves every committed puzzle.
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import { buildTargetPool } from "../target/build-pool";
import { formatTargetPool } from "../target/pool";
import { MAX_PAR, MIN_PAR } from "../target/validate";
import { TARGET_POOL_FILE } from "./load-target-pool";

const startedAt = performance.now();
const puzzles = buildTargetPool();
const seconds = (performance.now() - startedAt) / 1000;
const poolFile = formatTargetPool(puzzles);
writeFileSync(TARGET_POOL_FILE, poolFile);

const countOf = (matches: (puzzle: (typeof puzzles)[number]) => boolean) => puzzles.filter(matches).length;
const parDistribution = Array.from({ length: MAX_PAR - MIN_PAR + 1 }, (_, index) => MIN_PAR + index)
  .map((par) => `par ${par}: ${countOf((puzzle) => puzzle.par === par)}`)
  .join(", ");
const largeNumberCounts = [0, 1, 2, 3, 4]
  .map(
    (large) =>
      `${large} large: ${countOf((puzzle) => puzzle.numbers.filter((number) => number > 10).length === large)}`,
  )
  .join(", ");
const deals = new Set(puzzles.map((puzzle) => puzzle.numbers.join(" ")));
const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`;

console.log(`Wrote ${puzzles.length} Target puzzles to data/target/pool.txt in ${seconds.toFixed(1)} s`);
console.log(`Size: ${kilobytes(Buffer.byteLength(poolFile))} raw, ${kilobytes(gzipSync(poolFile).length)} gzipped`);
console.log(parDistribution);
console.log(`${largeNumberCounts}; ${deals.size} different deals`);
