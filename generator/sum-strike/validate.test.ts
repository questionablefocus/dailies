import { describe, expect, it } from "vitest";

import { puzzleFromRepeatKey, repeatKeyOf, type SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { buildSumStrikePool, findPoolPuzzleProblems } from "./build-pool";
import { formatSumStrikePool, readSumStrikePool } from "./pool";
import { NEEDS_A_GUESS, withSwappableBlock } from "./test-fixtures";
import { SHAPE_PROBLEM, validateSumStrikePuzzleFromPool } from "./validate";

const [poolPuzzle, otherPuzzle] = buildSumStrikePool(2) as [SumStrikePuzzle, SumStrikePuzzle];
const pool = readSumStrikePool(formatSumStrikePool([poolPuzzle]));
const nothingUsed = { pool, usedRepeatKeys: new Set<string>() };

function withSolution(puzzle: SumStrikePuzzle, keep: (row: number, column: number) => boolean): SumStrikePuzzle {
  return { ...puzzle, solution: puzzle.grid.map((row, rowIndex) => row.map((_, column) => keep(rowIndex, column))) };
}

describe("Validating a Strikeout puzzle before publishing", () => {
  it("finds nothing wrong with a puzzle from the pool", () => {
    expect(validateSumStrikePuzzleFromPool(poolPuzzle, nothingUsed)).toEqual([]);
  });

  it("refuses a definition that isn't a Strikeout puzzle", () => {
    expect(validateSumStrikePuzzleFromPool({ grid: [] }, nothingUsed)).toEqual([SHAPE_PROBLEM]);
  });

  it("refuses a grid and solution used before", () => {
    const used = { pool, usedRepeatKeys: new Set([repeatKeyOf(poolPuzzle)]) };

    expect(validateSumStrikePuzzleFromPool(poolPuzzle, used)).toEqual(["grid and solution used before"]);
  });

  it("refuses a puzzle that isn't in the pool", () => {
    expect(validateSumStrikePuzzleFromPool(otherPuzzle, nothingUsed)).toEqual([
      "grid and solution aren't in the puzzle pool",
    ]);
  });

  it("refuses too few or too many struck cells, and a row or column with nothing struck or nothing kept", () => {
    const struckDiagonal = withSolution(poolPuzzle, (row, column) => row !== column);
    const keptDiagonal = withSolution(poolPuzzle, (row, column) => row === column);
    const everyCellStruck = withSolution(poolPuzzle, () => false);

    expect(validateSumStrikePuzzleFromPool(struckDiagonal, nothingUsed)).toContain("7 struck cells, outside 15–21");
    expect(validateSumStrikePuzzleFromPool(keptDiagonal, nothingUsed)).toContain("42 struck cells, outside 15–21");
    expect(validateSumStrikePuzzleFromPool(everyCellStruck, nothingUsed)).toContain(
      "every row and column must strike at least one cell and keep at least one",
    );
  });
});

describe("Checking a pool puzzle in CI", () => {
  it("finds nothing wrong with a puzzle whose solution is the only one", () => {
    expect(findPoolPuzzleProblems(poolPuzzle)).toEqual([]);
  });

  it("catches a puzzle with more than one solution", () => {
    expect(findPoolPuzzleProblems(withSwappableBlock(poolPuzzle))).toContain("has more than one solution");
  });

  it("catches a puzzle that can only be solved by guessing", () => {
    expect(findPoolPuzzleProblems(puzzleFromRepeatKey(NEEDS_A_GUESS))).toContain(
      "can't be solved by line-by-line deduction, without guessing",
    );
  });
});
