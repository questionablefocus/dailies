import { describe, expect, it } from "vitest";

import { columnTargets, parsePuzzle, repeatKeyOf, rowTargets } from "./puzzle";
import { strikePuzzle } from "./test-puzzles";

const withGridCell = (value: unknown) => ({
  ...strikePuzzle,
  grid: strikePuzzle.grid.map((row, index) => (index === 0 ? [value, ...row.slice(1)] : row)),
});

describe("Reading a Strikeout puzzle definition", () => {
  it("accepts a 7×7 grid of digits 1–9 with a 7×7 keep/strike solution", () => {
    expect(parsePuzzle(JSON.parse(JSON.stringify(strikePuzzle)))).toEqual(strikePuzzle);
  });

  it.each([
    ["six rows", { ...strikePuzzle, grid: strikePuzzle.grid.slice(1) }],
    ["a short row", { ...strikePuzzle, grid: [strikePuzzle.grid[0]!.slice(1), ...strikePuzzle.grid.slice(1)] }],
    ["a zero", withGridCell(0)],
    ["a 10", withGridCell(10)],
    ["a fraction", withGridCell(2.5)],
    [
      "a solution that isn't true or false",
      { ...strikePuzzle, solution: strikePuzzle.solution.map(() => [1, 0, 1, 0, 1, 0, 1]) },
    ],
    ["no solution", { grid: strikePuzzle.grid }],
    ["not an object", "grid"],
  ])("refuses a definition with %s", (_, definition) => {
    expect(parsePuzzle(definition)).toBeUndefined();
  });
});

describe("A Strikeout puzzle's targets", () => {
  it("are the sums of the digits each row and column keeps in the solution", () => {
    expect(rowTargets(strikePuzzle)).toEqual([17, 19, 21, 26, 30, 23, 28]);
    expect(columnTargets(strikePuzzle)).toEqual([20, 24, 19, 20, 22, 27, 32]);
  });
});

describe("A Strikeout puzzle's repeat key", () => {
  it("is the grid's digits row by row, then the solution as 1 for kept and 0 for struck", () => {
    const [digits, pattern] = repeatKeyOf(strikePuzzle).split(" ");

    expect(digits).toBe(strikePuzzle.grid.flat().join(""));
    expect(pattern).toHaveLength(49);
    expect(pattern?.slice(0, 7)).toBe("1011101");
  });
});
