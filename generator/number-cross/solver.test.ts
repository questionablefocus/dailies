import { describe, expect, it } from "vitest";

import { largePuzzle, repeatedNumberPuzzle, smallPuzzle } from "../../games/number-cross/test-puzzles";
import { countSolutions, solveByDeduction } from "./solver";
import { NEEDS_A_GUESS, TWO_SOLUTIONS } from "./test-fixtures";

describe("Counting a Number Cross puzzle's solutions", () => {
  it("finds the one way to place the bank in the plan's examples", () => {
    expect(countSolutions(smallPuzzle)).toBe(1);
    expect(countSolutions(largePuzzle)).toBe(1);
    expect(countSolutions(NEEDS_A_GUESS)).toBe(1);
  });

  it("counts equal numbers swapped between blanks as the same way", () => {
    expect(countSolutions(repeatedNumberPuzzle)).toBe(1);
  });

  it("finds a second way when two bank numbers can swap", () => {
    expect(countSolutions(TWO_SOLUTIONS)).toBe(2);
    expect(countSolutions(TWO_SOLUTIONS, 1)).toBe(1);
  });
});

describe("Solving a Number Cross puzzle without guessing", () => {
  it("places every number of the plan's examples by deduction", () => {
    const width = largePuzzle.grid.length;
    const deduced = solveByDeduction(largePuzzle)!;

    expect(largePuzzle.blanks.map(([row, column]) => deduced[row * width + column])).toEqual(
      largePuzzle.blanks.map(([row, column]) => largePuzzle.grid[row]![column]),
    );
    expect(solveByDeduction(smallPuzzle)).toBeDefined();
  });

  it("uses a number that fits exactly as many blanks as the bank has copies of it", () => {
    expect(solveByDeduction(repeatedNumberPuzzle)).toBeDefined();
  });

  it("gets stuck on a puzzle with more than one solution, and on one that needs a guess", () => {
    expect(solveByDeduction(TWO_SOLUTIONS)).toBeUndefined();
    expect(solveByDeduction(NEEDS_A_GUESS)).toBeUndefined();
  });
});
