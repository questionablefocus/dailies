/**
 * Rebuilds the Sudoku puzzle pools (`data/sudoku/medium.txt`, `hard.txt`, `expert.txt`) and reports their sizes and how
 * many times their puzzles need their grade's techniques. Hard puzzles are scarce (about one random solution in 700
 * gives one), so the build is split into a fixed number of shards, each with its own seed, run on worker threads and
 * joined in shard order: the same pools whatever the machine. It takes several minutes. Run with
 * `pnpm puzzles:build-sudoku-pool` after changing the solver or the pool's rules; CI re-checks every committed puzzle
 * rather than rebuilding the pool.
 */
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

import { gameBySlug } from "../../games/catalog";
import { type Difficulty, DIFFICULTIES } from "../../games/sudoku/puzzle";
import { buildSudokuPool, type BuiltSudokuPuzzle, POOL_SEED, POOL_SIZES } from "../sudoku/build-pool";
import { formatSudokuPool, sudokuPoolPath } from "../sudoku/pool";
import { countsOf, writePoolFile } from "./pool-files";

const SHARDS = 8;

interface ShardJob {
  sizes: Record<Difficulty, number>;
  seed: string;
}

if (isMainThread) {
  const startedAt = performance.now();
  const shards = await Promise.all(Array.from({ length: SHARDS }, (_, shard) => buildShard(shard)));
  const built = shards.flat();
  if (new Set(built.map(({ puzzle }) => puzzle.givens)).size !== built.length) {
    throw new Error("Two shards made the same puzzle");
  }
  for (const difficulty of DIFFICULTIES) {
    const entries = built.filter(({ puzzle }) => puzzle.difficulty === difficulty);
    writePoolFile(sudokuPoolPath(difficulty), formatSudokuPool(entries.map(({ puzzle }) => puzzle)), {
      puzzles: entries.length,
      game: `${difficulty} ${gameBySlug.sudoku.name}`,
      startedAt,
    });
  }
  reportStuckPoints(built);
} else {
  const { sizes, seed } = workerData as ShardJob;
  // oxlint-disable-next-line require-post-message-target-origin -- a worker thread's port, not a window
  parentPort!.postMessage(buildSudokuPool(sizes, seed));
}

/** Builds one shard's share of each difficulty on a worker thread. */
function buildShard(shard: number): Promise<BuiltSudokuPuzzle[]> {
  const sizes = Object.fromEntries(
    DIFFICULTIES.map((difficulty) => [difficulty, shareOf(POOL_SIZES[difficulty], shard)]),
  ) as Record<Difficulty, number>;
  const job: ShardJob = { sizes, seed: `${POOL_SEED}:${shard}` };
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job });
    const onExit = (code: number) =>
      reject(new Error(`Shard ${shard} worker exited before sending puzzles (code ${code})`));
    const onError = (error: Error) => {
      worker.off("exit", onExit);
      reject(error);
    };
    worker.once("exit", onExit);
    worker.once("error", onError);
    worker.once("message", (result: BuiltSudokuPuzzle[]) => {
      worker.off("exit", onExit);
      worker.off("error", onError);
      resolve(result);
    });
  });
}

/** A shard's share of a total, the first shards taking one more when it doesn't divide evenly. */
function shareOf(total: number, shard: number): number {
  return Math.floor(total / SHARDS) + (shard < total % SHARDS ? 1 : 0);
}

function reportStuckPoints(built: readonly BuiltSudokuPuzzle[]) {
  for (const difficulty of DIFFICULTIES) {
    const stuckPoints = built
      .filter(({ puzzle }) => puzzle.difficulty === difficulty)
      .map((entry) => entry.stuckPoints);
    console.log(`${difficulty}: times its techniques are needed: ${countsOf(stuckPoints)}`);
  }
}
