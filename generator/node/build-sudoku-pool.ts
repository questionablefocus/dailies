/**
 * Rebuilds the Sudoku puzzle pool (`data/sudoku/pool.txt`) and reports its size and how many times its puzzles need
 * their grade's techniques. Hard puzzles are scarce (about one random solution in 700 gives one), so the build is split
 * into a fixed number of shards, each with its own seed, run on worker threads and joined in shard order: the same pool
 * whatever the machine. It takes several minutes. Run with `pnpm puzzles:build-sudoku-pool` after changing the solver
 * or the pool's rules; CI re-checks every committed puzzle rather than rebuilding the pool.
 */
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

import { type Difficulty, DIFFICULTIES, type SudokuPuzzle } from "../../games/sudoku/puzzle";
import { buildSudokuPool, POOL_SEED, POOL_SIZES } from "../sudoku/build-pool";
import { solveLikeAPlayer } from "../sudoku/grade";
import { formatSudokuPool, SUDOKU_POOL_PATH } from "../sudoku/pool";
import { writePoolFile } from "./pool-files";

const SHARDS = 8;

interface ShardJob {
  sizes: Record<Difficulty, number>;
  seed: string;
}

if (isMainThread) {
  const startedAt = performance.now();
  const shards = await Promise.all(Array.from({ length: SHARDS }, (_, shard) => buildShard(shard)));
  const puzzles = shards.flat();
  if (new Set(puzzles.map((puzzle) => puzzle.givens)).size !== puzzles.length) {
    throw new Error("Two shards made the same puzzle");
  }
  writePoolFile(SUDOKU_POOL_PATH, formatSudokuPool(puzzles), { puzzles: puzzles.length, game: "Sudoku", startedAt });
  reportStuckPoints(puzzles);
} else {
  const { sizes, seed } = workerData as ShardJob;
  // oxlint-disable-next-line require-post-message-target-origin -- a worker thread's port, not a window
  parentPort!.postMessage(buildSudokuPool(sizes, seed));
}

/** Builds one shard's share of each difficulty on a worker thread. */
function buildShard(shard: number): Promise<SudokuPuzzle[]> {
  const sizes = Object.fromEntries(
    DIFFICULTIES.map((difficulty) => [difficulty, shareOf(POOL_SIZES[difficulty], shard)]),
  ) as Record<Difficulty, number>;
  const job: ShardJob = { sizes, seed: `${POOL_SEED}:${shard}` };
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job });
    worker.once("message", resolve);
    worker.once("error", reject);
  });
}

/** A shard's share of a total, the first shards taking one more when it doesn't divide evenly. */
function shareOf(total: number, shard: number): number {
  return Math.floor(total / SHARDS) + (shard < total % SHARDS ? 1 : 0);
}

function reportStuckPoints(puzzles: readonly SudokuPuzzle[]) {
  for (const difficulty of DIFFICULTIES) {
    const counts = new Map<number, number>();
    for (const puzzle of puzzles.filter((candidate) => candidate.difficulty === difficulty)) {
      const stuckPoints = solveLikeAPlayer(puzzle.givens).stuckPointsByGrade[difficulty];
      counts.set(stuckPoints, (counts.get(stuckPoints) ?? 0) + 1);
    }
    const summary = [...counts.entries()]
      .toSorted(([first], [second]) => first - second)
      .map(([stuckPoints, count]) => `${stuckPoints}: ${count}`)
      .join(", ");
    console.log(`${difficulty}: times its techniques are needed: ${summary}`);
  }
}
