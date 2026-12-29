import {
  columnTargets,
  GRID_SIZE,
  parsePuzzle,
  repeatKeyOf,
  rowTargets,
  type SumStrikePuzzle,
} from "../../games/sum-strike/puzzle";
import { createSeededRandom, type Random } from "../seeded-random";
import { countSolutions } from "./solver";
import { findPublishingProblems, MAX_STRUCK_CELLS, MIN_STRUCK_CELLS, SHAPE_PROBLEM } from "./validate";

/** Six years of daily puzzles. */
export const POOL_SIZE = 2200;

/** The seed the pool is built from, so `pnpm puzzles:build-sum-strike-pool` always builds the same pool. */
const POOL_SEED = "sum-strike-pool:v1";

/**
 * Builds the pool, offline only (it runs the solver): a grid of random digits 1–9 and a random keep/strike pattern
 * with 15–21 struck cells, kept only if every row and column strikes and keeps a cell and the solver proves the
 * pattern is the grid's only solution for the targets it makes.
 */
export function buildSumStrikePool(size = POOL_SIZE, seed = POOL_SEED): SumStrikePuzzle[] {
  const random = createSeededRandom(seed);
  const puzzles: SumStrikePuzzle[] = [];
  const repeatKeys = new Set<string>();
  while (puzzles.length < size) {
    const puzzle = randomPuzzle(random);
    if (findPublishingProblems(puzzle).length > 0 || !hasOneSolution(puzzle)) continue;
    if (repeatKeys.has(repeatKeyOf(puzzle))) continue;
    repeatKeys.add(repeatKeyOf(puzzle));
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

function hasOneSolution(puzzle: SumStrikePuzzle): boolean {
  return countSolutions(puzzle.grid, rowTargets(puzzle), columnTargets(puzzle)).count === 1;
}

/**
 * Everything wrong with a pool puzzle: its shape, its difficulty, and whether the solver finds its solution to be the
 * only one. CI runs it over every pool puzzle.
 */
export function findPoolPuzzleProblems(definition: unknown): string[] {
  const puzzle = parsePuzzle(definition);
  if (!puzzle) return [SHAPE_PROBLEM];
  const problems = findPublishingProblems(puzzle);
  const solved = countSolutions(puzzle.grid, rowTargets(puzzle), columnTargets(puzzle));
  if (solved.count !== 1) problems.push(`has ${solved.count === 0 ? "no" : "more than one"} solution`);
  return problems;
}
