import { GRID_SIZE, parsePuzzle, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { between, createSeededRandom, drawFrom, type Random } from "../seeded-random";
import { lineDeductionSweeps } from "./deduce";
import { countSolutions } from "./solver";
import {
  findPublishingProblems,
  MAX_DEDUCTION_SWEEPS,
  MAX_STRUCK_CELLS,
  MIN_STRUCK_CELLS,
  SHAPE_PROBLEM,
} from "./validate";

/** Six years of daily puzzles. */
export const POOL_SIZE = 2200;

/** The seed the pool is built from, so `pnpm puzzles:build-sum-strike-pool` always builds the same pool. */
const POOL_SEED = "sum-strike-pool:v2";

/**
 * Builds the pool, offline only (it runs the solver): a grid of random digits 1–9 and a random keep/strike pattern
 * with `MIN_STRUCK_CELLS` to `MAX_STRUCK_CELLS` struck cells, kept only if it is a valid pool puzzle (see
 * `findPoolPuzzleProblems`) and not drawn before.
 */
export function buildSumStrikePool(
  size = POOL_SIZE,
  seed = POOL_SEED,
  maxAttempts = Math.max(size * 10_000, 100_000),
): SumStrikePuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: SumStrikePuzzle[] = [];
  const repeatKeys = new Set<string>();
  let attempts = 0;
  while (puzzles.length < size) {
    if (attempts >= maxAttempts) {
      throw new Error(`Could only build ${puzzles.length} of ${size} Sum Strike puzzles after ${attempts} attempts`);
    }
    attempts += 1;
    const puzzle = randomPuzzle(random);
    const repeatKey = repeatKeyOf(puzzle);
    if (repeatKeys.has(repeatKey) || findPoolPuzzleProblems(puzzle).length > 0) continue;
    repeatKeys.add(repeatKey);
    puzzles.push(puzzle);
  }
  return puzzles;
}

const CELL_INDEXES = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, cell) => cell);

function randomPuzzle(random: Random): SumStrikePuzzle {
  const grid = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => between({ min: 1, max: 9 }, random)),
  );
  const struckCount = between({ min: MIN_STRUCK_CELLS, max: MAX_STRUCK_CELLS }, random);
  const struck = new Set(drawFrom(CELL_INDEXES, struckCount, random));
  const solution = grid.map((row, rowIndex) => row.map((_, column) => !struck.has(rowIndex * GRID_SIZE + column)));
  return { grid, solution };
}

/**
 * What makes a puzzle unfit for the pool, cheapest check first, stopping at the first that fails: its shape and the
 * publishing rules (`findPublishingProblems`), then that line-by-line deduction solves it without guessing in at most
 * `MAX_DEDUCTION_SWEEPS` sweeps, then that the exhaustive solver finds its solution to be the only one. Settling every
 * cell by deduction already rules out a second solution, so the solver re-proves it independently. The builder keeps
 * only puzzles with no problems, and CI runs this over every pool puzzle.
 */
export function findPoolPuzzleProblems(definition: unknown): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const publishingProblems = findPublishingProblems(puzzle);
  if (publishingProblems.length > 0) return publishingProblems;
  const deductionProblems = findDeductionProblems(puzzle);
  if (deductionProblems.length > 0) return deductionProblems;
  const { count } = countSolutions(puzzle);
  return count === 1 ? [] : [`has ${count === 0 ? "no" : "more than one"} solution`];
}

function findDeductionProblems(puzzle: SumStrikePuzzle): string[] {
  const sweeps = lineDeductionSweeps(puzzle);
  if (sweeps === undefined) return ["can't be solved by line-by-line deduction, without guessing"];
  if (sweeps <= MAX_DEDUCTION_SWEEPS) return [];
  return [`needs ${sweeps} sweeps of line-by-line deduction, over ${MAX_DEDUCTION_SWEEPS}`];
}
