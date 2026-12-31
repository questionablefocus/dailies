import { beforeAll, describe, expect, it } from "vitest";

import { type Difficulty, DIFFICULTIES, type SudokuPuzzle } from "../../games/sudoku/puzzle";
import { findPoolPuzzleProblems } from "../sudoku/build-pool";
import { formatSudokuPool, readSudokuPool, sudokuPoolPath } from "../sudoku/pool";
import { diskDataFiles } from "./disk-data-files";

/** Days a year each difficulty is the daily: medium and expert two days a week, hard three. */
const DAYS_A_YEAR: Record<Difficulty, number> = { medium: 2 * 52, hard: 3 * 52, expert: 2 * 52 };

const puzzlesByDifficulty = {} as Record<Difficulty, SudokuPuzzle[]>;
const rawByDifficulty = {} as Record<Difficulty, string>;
let allPuzzles: SudokuPuzzle[];

beforeAll(async () => {
  for (const difficulty of DIFFICULTIES) {
    // oxlint-disable-next-line no-await-in-loop -- only 3 files
    const raw = await diskDataFiles.read(sudokuPoolPath(difficulty));
    rawByDifficulty[difficulty] = raw;
    const pool = readSudokuPool(raw, difficulty);
    puzzlesByDifficulty[difficulty] = pool.repeatKeys.map((repeatKey) => pool.puzzleFor(repeatKey)!);
  }
  allPuzzles = DIFFICULTIES.flatMap((difficulty) => puzzlesByDifficulty[difficulty]);
});

/** Rebuilding the pools takes minutes (`pnpm puzzles:build-sudoku-pool`), so CI re-checks every puzzle instead. */
describe("the sharded Sudoku puzzle pools", () => {
  it("holds only puzzles with one solution, graded as listed and firmly inside their difficulty", () => {
    const problems = allPuzzles.flatMap((puzzle) =>
      findPoolPuzzleProblems(puzzle).map((problem) => `${puzzle.givens}: ${problem}`),
    );

    expect(problems).toEqual([]);
  }, 60_000);

  it("never repeats givens or a solution across any difficulty shard", () => {
    expect(new Set(allPuzzles.map((puzzle) => puzzle.givens)).size).toBe(allPuzzles.length);
    expect(new Set(allPuzzles.map((puzzle) => puzzle.solution)).size).toBe(allPuzzles.length);
  });

  it.each(DIFFICULTIES)("has at least five years of %s puzzles in fixed 164-byte lines", (difficulty) => {
    const puzzles = puzzlesByDifficulty[difficulty];
    const raw = rawByDifficulty[difficulty];

    expect(puzzles.length).toBeGreaterThanOrEqual(5 * DAYS_A_YEAR[difficulty]);
    expect(Buffer.byteLength(raw)).toBe(puzzles.length * 164);
    expect(formatSudokuPool(puzzles) === raw).toBe(true);
  });
});
