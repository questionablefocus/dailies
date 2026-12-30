import { GRID_SIZE, parsePuzzle, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { createSeededRandom, type Random } from "../seeded-random";
import { lineDeductionSweeps } from "./deduce";
import { countSolutions } from "./solver";
import { findPublishingProblems, MAX_STRUCK_CELLS, MIN_STRUCK_CELLS, SHAPE_PROBLEM } from "./validate";

/** Six years of daily puzzles. */
export const POOL_SIZE = 2200;

/** The seed the pool is built from, so `pnpm puzzles:build-sum-strike-pool` always builds the same pool. */
const POOL_SEED = "sum-strike-pool:v2";

/** The most sweeps of line-by-line deduction a pool puzzle may need (see `lineDeductionSweeps`). */
export const MAX_DEDUCTION_SWEEPS = 3;

/**
 * Builds the pool, offline only (it runs the solver): a grid of random digits 1–9 and a random keep/strike pattern
 * with 20–26 struck cells, kept only if every row and column strikes and keeps a cell, no target is over 28, the solver
 * proves the pattern is the grid's only solution, and it can be found by line-by-line deduction, without guessing, in
 * at most 3 sweeps.
 */
export function buildSumStrikePool(size = POOL_SIZE, seed = POOL_SEED): SumStrikePuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: SumStrikePuzzle[] = [];
  const repeatKeys = new Set<string>();
  while (puzzles.length < size) {
    const puzzle = randomPuzzle(random);
    if (findPublishingProblems(puzzle).length > 0) continue;
    const repeatKey = repeatKeyOf(puzzle);
    if (repeatKeys.has(repeatKey)) continue;
    // Deduction first: it is the cheaper check, and settling every cell already rules out a second solution.
    if (!isDeducibleInFewSweeps(puzzle) || countSolutions(puzzle).count !== 1) continue;
    repeatKeys.add(repeatKey);
    puzzles.push(puzzle);
  }
  return puzzles;
}

function isDeducibleInFewSweeps(puzzle: SumStrikePuzzle): boolean {
  return (lineDeductionSweeps(puzzle) ?? Infinity) <= MAX_DEDUCTION_SWEEPS;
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
 * Everything wrong with a pool puzzle: its shape, its difficulty, whether the solver finds its solution to be the only
 * one, and whether it can be solved without guessing in few enough sweeps. CI runs it over every pool puzzle.
 */
export function findPoolPuzzleProblems(definition: unknown): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const problems = findPublishingProblems(puzzle);
  const { count } = countSolutions(puzzle);
  if (count !== 1) problems.push(`has ${count === 0 ? "no" : "more than one"} solution`);
  else problems.push(...deductionProblems(puzzle));
  return problems;
}

function deductionProblems(puzzle: SumStrikePuzzle): string[] {
  const sweeps = lineDeductionSweeps(puzzle);
  if (sweeps === undefined) return ["can't be solved by line-by-line deduction, without guessing"];
  if (sweeps <= MAX_DEDUCTION_SWEEPS) return [];
  return [`needs ${sweeps} sweeps of line-by-line deduction, over ${MAX_DEDUCTION_SWEEPS}`];
}
