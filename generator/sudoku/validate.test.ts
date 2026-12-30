import { describe, expect, it } from "vitest";

import type { SudokuPuzzle } from "../../games/sudoku/puzzle";
import { sudokuPuzzle } from "../../games/sudoku/test-puzzles";
import { buildSudokuPool, findPoolPuzzleProblems } from "./build-pool";
import { countSolutions } from "./count-solutions";
import { createSudokuMaker } from "./maker";
import { formatSudokuPool, readSudokuPool } from "./pool";
import { PUZZLE_NEEDING } from "./test-fixtures";
import { SHAPE_PROBLEM, validateSudokuPuzzleFromPool } from "./validate";

const WEDNESDAY = "2026-12-30";
const MONDAY = "2026-12-28";
const SATURDAY = "2027-01-02";

/** A test puzzle as a pool entry of a difficulty (the validator trusts the pool's grades, which CI re-checks). */
function entry(givens: string, difficulty: SudokuPuzzle["difficulty"]): SudokuPuzzle {
  return { givens, solution: countSolutions(givens).first!, difficulty };
}

const medium = entry(PUZZLE_NEEDING["naked pair"]!, "medium");
const expert = entry(PUZZLE_NEEDING.swordfish!, "expert");
const pool = readSudokuPool(formatSudokuPool([sudokuPuzzle, medium, expert]));
const onWednesday = { pool, usedRepeatKeys: new Set<string>(), date: WEDNESDAY };

describe("Validating a Sudoku puzzle before publishing", () => {
  it("finds nothing wrong with the pool's puzzle on a day of its difficulty", () => {
    expect(validateSudokuPuzzleFromPool(sudokuPuzzle, onWednesday)).toEqual([]);
    expect(validateSudokuPuzzleFromPool(medium, { ...onWednesday, date: MONDAY })).toEqual([]);
  });

  it("refuses a puzzle on a day of another difficulty", () => {
    expect(validateSudokuPuzzleFromPool(sudokuPuzzle, { ...onWednesday, date: SATURDAY })).toEqual([
      "2027-01-02 is for expert puzzles, not hard",
    ]);
  });

  it("refuses a definition that isn't a Sudoku puzzle", () => {
    expect(validateSudokuPuzzleFromPool({ givens: "123" }, onWednesday)).toEqual([SHAPE_PROBLEM]);
  });

  it("refuses givens used before", () => {
    const used = { ...onWednesday, usedRepeatKeys: new Set([sudokuPuzzle.givens]) };

    expect(validateSudokuPuzzleFromPool(sudokuPuzzle, used)).toEqual(["givens used before"]);
  });

  it("refuses givens that aren't in the pool, or a definition that isn't exactly the pool's entry", () => {
    const notInPool = entry(PUZZLE_NEEDING["X-wing"]!, "hard");
    const relabelled = { ...expert, difficulty: "hard" as const };

    expect(validateSudokuPuzzleFromPool(notInPool, onWednesday)).toEqual(["givens aren't in the puzzle pool"]);
    expect(validateSudokuPuzzleFromPool(relabelled, onWednesday)).toEqual([
      "isn't exactly the pool's puzzle for its givens",
    ]);
  });

  it("refuses a grid where every cell is a given", () => {
    const nothingToPlay = { ...sudokuPuzzle, givens: sudokuPuzzle.solution };

    expect(validateSudokuPuzzleFromPool(nothingToPlay, onWednesday)).toEqual([
      "every cell is a given",
      "givens aren't in the puzzle pool",
    ]);
  });
});

describe("Sudoku's maker", () => {
  const maker = createSudokuMaker({ read: async () => formatSudokuPool([sudokuPuzzle, medium, expert]) });

  it("picks an unused puzzle of the day's difficulty, which then validates", async () => {
    expect(await maker.generate("seed", new Set(), MONDAY)).toEqual(medium);
    expect(await maker.generate("seed", new Set(), WEDNESDAY)).toEqual(sudokuPuzzle);
    expect(await maker.generate("seed", new Set(), SATURDAY)).toEqual(expert);
    expect(await maker.validate(expert, new Set(), SATURDAY)).toEqual([]);
  });

  it("fails, naming the difficulty, once every puzzle of the day's difficulty has been used", async () => {
    await expect(maker.generate("seed", new Set([medium.givens]), MONDAY)).rejects.toThrow(
      "Every medium Sudoku puzzle in the pool has been used",
    );
  });
});

describe("Reading the Sudoku pool file", () => {
  it("lists each difficulty's puzzles, and reads a puzzle from its line", () => {
    expect(pool.repeatKeys).toEqual([sudokuPuzzle.givens, medium.givens, expert.givens]);
    expect(pool.repeatKeysOf("medium")).toEqual([medium.givens]);
    expect(pool.puzzleFor(expert.givens)).toEqual(expert);
    expect(pool.puzzleFor("not in the pool")).toBeUndefined();
  });

  it("refuses a malformed line once its puzzle is asked for", () => {
    const badSolution = readSudokuPool(`${sudokuPuzzle.givens} ${"1".repeat(81)} hard\n`);

    expect(() => badSolution.puzzleFor(sudokuPuzzle.givens)).toThrow("Not a Sudoku pool line");
  });
});

describe("What the Sudoku pool takes", () => {
  it("builds puzzles that are unique and firmly inside their difficulty", () => {
    const built = buildSudokuPool({ medium: 1, hard: 0, expert: 1 }, "test");

    expect(built.map((puzzle) => puzzle.difficulty).toSorted()).toEqual(["expert", "medium"]);
    expect(built.flatMap(findPoolPuzzleProblems)).toEqual([]);
  });

  it("refuses a puzzle with nothing to play, more than one solution, or a wrong solution", () => {
    const solved = sudokuPuzzle.solution;

    expect(findPoolPuzzleProblems({ ...sudokuPuzzle, givens: solved })).toEqual(["every cell is a given"]);
    expect(findPoolPuzzleProblems({ ...sudokuPuzzle, givens: "0".repeat(18) + solved.slice(18) })).toEqual([
      "has more than one solution",
    ]);
    expect(findPoolPuzzleProblems({ givens: "x" })).toEqual([SHAPE_PROBLEM]);
  });

  it("refuses a puzzle graded other than its difficulty", () => {
    expect(findPoolPuzzleProblems(entry(PUZZLE_NEEDING["hidden single"]!, "medium"))).toEqual([
      "graded easy, not medium",
    ]);
    expect(findPoolPuzzleProblems(entry(PUZZLE_NEEDING.swordfish!, "hard"))).toEqual(["graded expert, not hard"]);
  });

  it("refuses a puzzle that needs its difficulty's techniques too few times", () => {
    expect(findPoolPuzzleProblems(entry(PUZZLE_NEEDING["X-wing"]!, "hard"))).toEqual([
      "needs hard techniques once, not at least 2 times",
    ]);
  });
});
