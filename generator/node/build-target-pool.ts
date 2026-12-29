/**
 * Rebuilds the Target puzzle pool (`data/target/pool.txt`) with the solver, and reports its size and par
 * distribution. Run with `pnpm puzzles:build-target-pool` after changing the solver or the pool's rules; a test fails
 * until the committed pool matches what the solver finds.
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import { buildTargetPool, formatTargetPool, MAX_PAR, MIN_PAR } from "../target/pool";
import { TARGET_POOL_FILE } from "./load-target-pool";

const startedAt = performance.now();
const puzzles = buildTargetPool();
const seconds = (performance.now() - startedAt) / 1000;
const msPerPuzzle = (seconds * 1000) / puzzles.length;
const poolFile = formatTargetPool(puzzles);
writeFileSync(TARGET_POOL_FILE, poolFile);

const parDistribution = [MIN_PAR, MIN_PAR + 1, MAX_PAR]
  .map((par) => `par ${par}: ${puzzles.filter((puzzle) => puzzle.par === par).length}`)
  .join(", ");
const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`;
console.log(
  `Wrote ${puzzles.length} Target puzzles to data/target/pool.txt in ${seconds.toFixed(1)} s (${msPerPuzzle.toFixed(1)} ms a puzzle)`,
);
console.log(`Size: ${kilobytes(Buffer.byteLength(poolFile))} raw, ${kilobytes(gzipSync(poolFile).length)} gzipped`);
console.log(parDistribution);
