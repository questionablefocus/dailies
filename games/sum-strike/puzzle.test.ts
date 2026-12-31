import { describe, expect, it } from "vitest";

import { parsePuzzle, puzzleFromRepeatKey, repeatKeyOf, targetsOf } from "./puzzle";
import { strikePuzzle } from "./test-puzzles";

const withGridCell = (value: unknown) => ({
  ...strikePuzzle,
  grid: strikePuzzle.grid.map((row, index) => (index === 0 ? [value, ...row.slice(1)] : row)),
});

describe("Reading a Sum Strike puzzle definition", () => {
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
    [
      "a degenerate solution that strikes nothing",
      { ...strikePuzzle, solution: strikePuzzle.solution.map((row) => row.map(() => true)) },
    ],
    ["no solution", { grid: strikePuzzle.grid }],
    ["not an object", "grid"],
    ["an array", []],
  ])("refuses a definition with %s", (_, definition) => {
    expect(parsePuzzle(definition)).toBeUndefined();
  });
});

describe("A Sum Strike puzzle's targets", () => {
  it("are the sums of the digits each row and column keeps in the solution", () => {
    expect(targetsOf(strikePuzzle)).toEqual({
      rows: [17, 19, 21, 26, 30, 23, 28],
      columns: [20, 24, 19, 20, 22, 27, 32],
    });
  });
  it("changes only the affected row and column targets when a cell is struck instead of kept", () => {
    const before = targetsOf(strikePuzzle);
    const modified = {
      ...strikePuzzle,
      solution: strikePuzzle.solution.map((row, rowIndex) =>
        row.map((keep, columnIndex) => (rowIndex === 0 && columnIndex === 0 ? false : keep)),
      ),
    };
    const after = targetsOf(modified);
    const digit = strikePuzzle.grid[0]![0]!;

    expect(after.rows[0]).toBe(before.rows[0]! - digit);
    expect(after.rows.slice(1)).toEqual(before.rows.slice(1));
    expect(after.columns[0]).toBe(before.columns[0]! - digit);
    expect(after.columns.slice(1)).toEqual(before.columns.slice(1));
  });
});

describe("A Sum Strike puzzle's repeat key", () => {
  it("is the grid's digits row by row, then the solution as 1 for kept and 0 for struck", () => {
    const [digits, pattern] = repeatKeyOf(strikePuzzle).split(" ");

    expect(digits).toBe(strikePuzzle.grid.flat().join(""));
    expect(pattern).toHaveLength(49);
    expect(pattern?.slice(0, 7)).toBe("1011101");
  });
});

describe("Reading a puzzle back from its repeat key", () => {
  it("gives back the puzzle the key was made from", () => {
    expect(puzzleFromRepeatKey(repeatKeyOf(strikePuzzle))).toEqual(strikePuzzle);
  });

  it("refuses a malformed key", () => {
    expect(() => puzzleFromRepeatKey(`${"0".repeat(49)} ${"1".repeat(49)}`)).toThrow("Not a Sum Strike repeat key");
  });
});
