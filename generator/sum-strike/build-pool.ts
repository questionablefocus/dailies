import { GRID_SIZE, parsePuzzle, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { createSeededRandom, type Random } from "../seeded-random";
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
export function buildSumStrikePool(size = POOL_SIZE, seed = POOL_SEED): SumStrikePuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: SumStrikePuzzle[] = [];
  const repeatKeys = new Set<string>();
  while (puzzles.length < size) {
    const puzzle = randomPuzzle(random);
    const repeatKey = repeatKeyOf(puzzle);
    if (repeatKeys.has(repeatKey) || findPoolPuzzleProblems(puzzle).length > 0) continue;
    repeatKeys.add(repeatKey);
    puzzles.push(puzzle);
  }
  return puzzles;
}

function randomPuzzle(random: Random): SumStrikePuzzle {
  const grid = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => 1 + Math.floor(random() * 9)),
  );
  const struckCount = MIN_STRUCK_CELLS + Math.floor(random() * (MAX_STRUCK_CELLS - MIN_STRUCK_CELLS + 1));
  const struck = new Set(drawCells(struckCount, random));
  const solution = grid.map((row, rowIndex) => row.map((_, column) => !struck.has(rowIndex * GRID_SIZE + column)));
  return { grid, solution };
}

function drawCells(count: number, random: Random): number[] {
  const cells = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, cell) => cell);
  return Array.from({ length: count }, () => cells.splice(Math.floor(random() * cells.length), 1)[0]!);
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
