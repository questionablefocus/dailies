import { beforeAll, describe, expect, it } from "vitest";

import { DIFFICULTIES, type SudokuPuzzle } from "../../games/sudoku/puzzle";
import { findPoolPuzzleProblems } from "../sudoku/build-pool";
import { readSudokuPool, SUDOKU_POOL_PATH } from "../sudoku/pool";
import { diskDataFiles } from "./load-word-lists";

/** Days a year each difficulty is the daily: medium and expert two days a week, hard three. */
const DAYS_A_YEAR = { medium: 2 * 52, hard: 3 * 52, expert: 2 * 52 };

let puzzles: SudokuPuzzle[];

beforeAll(async () => {
  const pool = readSudokuPool(await diskDataFiles.read(SUDOKU_POOL_PATH));
  puzzles = pool.repeatKeys.map((repeatKey) => pool.puzzleFor(repeatKey)!);
});

/** Rebuilding the pool takes minutes (`pnpm puzzles:build-sudoku-pool`), so CI re-checks every puzzle in it instead. */
describe("the Sudoku puzzle pool", () => {
  it("holds only puzzles with one solution, graded as listed and firmly inside their difficulty", () => {
    const problems = puzzles.flatMap((puzzle) =>
      findPoolPuzzleProblems(puzzle).map((problem) => `${puzzle.givens}: ${problem}`),
    );

    expect(problems).toEqual([]);
  }, 60_000);

  it("never repeats givens or a solution", () => {
    expect(new Set(puzzles.map((puzzle) => puzzle.givens)).size).toBe(puzzles.length);
    expect(new Set(puzzles.map((puzzle) => puzzle.solution)).size).toBe(puzzles.length);
  });

  it.each(DIFFICULTIES)("has at least five years of %s puzzles", (difficulty) => {
    const count = puzzles.filter((puzzle) => puzzle.difficulty === difficulty).length;

    expect(count).toBeGreaterThanOrEqual(5 * DAYS_A_YEAR[difficulty]);
  });
});
