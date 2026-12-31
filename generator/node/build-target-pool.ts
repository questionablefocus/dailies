/**
 * Rebuilds the Target puzzle pool (`data/target/pool.txt`) with the solver, and reports its size, par distribution and
 * how often deals repeat. Run with `pnpm puzzles:build-target-pool` after changing the solver or the pool's rules; a
 * test re-solves every committed puzzle.
 */
import { gameBySlug } from "../../games/catalog";
import { buildTargetPool } from "../target/build-pool";
import { formatTargetPool, TARGET_POOL_PATH } from "../target/pool";
import { MAX_PAR, MIN_PAR } from "../target/validate";
import { writePoolFile } from "./pool-files";

const startedAt = performance.now();
const puzzles = buildTargetPool();
writePoolFile(TARGET_POOL_PATH, formatTargetPool(puzzles), {
  puzzles: puzzles.length,
  game: gameBySlug.target.name,
  startedAt,
});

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
console.log(parDistribution);
console.log(`${largeNumberCounts}; ${deals.size} different deals`);
