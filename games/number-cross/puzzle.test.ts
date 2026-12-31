import { describe, expect, it } from "vitest";

import { bankOf, equationsOf, equationsThrough, parsePuzzle, puzzleFromRepeatKey, repeatKeyOf, sizeOn } from "./puzzle";
import { largePuzzle, puzzleFrom, repeatedNumberPuzzle, smallPuzzle, smallRows, threeCell } from "./test-puzzles";

describe("Reading a Number Cross puzzle", () => {
  it("reads a size, a grid of equations and the blanks, keeping only those fields", () => {
    expect(parsePuzzle({ ...smallPuzzle, extra: "ignored" })).toEqual(smallPuzzle);
    expect(parsePuzzle(JSON.parse(JSON.stringify(largePuzzle)))).toEqual(largePuzzle);
  });

  it.each([
    ["not an object", "puzzle"],
    ["an unknown size", { ...smallPuzzle, size: "huge" }],
    ["a grid that isn't the size's width", { ...largePuzzle, size: "medium" }],
    ["no blanks", { ...smallPuzzle, blanks: [] }],
    ["a number over 99", { ...smallPuzzle, grid: withSquare(smallPuzzle.grid, [4, 4], 100) }],
    ["a number that isn't whole", { ...smallPuzzle, grid: withSquare(smallPuzzle.grid, [0, 2], 1.5) }],
    ["the same blank twice", { ...smallPuzzle, blanks: [threeCell, threeCell] }],
    ["a blank on an operator", { ...smallPuzzle, blanks: [[0, 1]] }],
    ["a blank on an empty square", { ...smallPuzzle, blanks: [[1, 0]] }],
    ["a blank off the grid", { ...smallPuzzle, blanks: [[0, 5]] }],
  ])("refuses %s", (_, definition) => {
    expect(parsePuzzle(definition)).toBeUndefined();
  });

  it.each([
    ["an equation that isn't true", ["?12 * 2 = 25", ". . + . *", ". . 46 . 3", ". . = . =", ". . 48 . 75"]],
    ["division that isn't exact", ["?7 / 2 = 3", "* . . . -", "3 . . . 1", "= . . . =", "21 . . . 2"]],
    [
      "a run of filled squares that isn't an equation",
      ["?12 * 2 = 24", ". . + . *", ". . 46 1 3", ". . = . =", ". . 48 . 72"],
    ],
    ["a number in no equation", ["?12 * 2 = 24", ". . + . *", "9 . 46 . 3", ". . = . =", ". . 48 . 72"]],
    ["an operator in no equation", ["?12 * 2 = 24", ". . + . *", "+ . 46 . 3", ". . = . =", ". . 48 . 72"]],
    ["two equations that don't connect", ["?6 + 6 = 12", ". . . . .", ". . . . .", ". . . . .", "2 + 3 = 5"]],
    ["a layout that doesn't reach every edge", ["?2 + 3 = 5", ". . . . .", ". . . . .", ". . . . .", ". . . . ."]],
    // Connected equations that reach the top and left edges always sit on the lattice, so a puzzle off it also misses
    // an edge: here a down equation in column 1 leaves the first and last columns empty.
    ["numbers off the lattice", [". ?2 . . .", ". + . . .", ". 3 . . .", ". = . . .", ". 5 . . ."]],
  ])("refuses %s", (_, rows) => {
    expect(parsePuzzle(puzzleFrom("small", rows))).toBeUndefined();
  });

  it("checks a puzzle made in code the same way when it's first used", () => {
    expect(() => equationsOf({ ...smallPuzzle, blanks: [threeCell, threeCell] })).toThrow("Not a Number Cross puzzle");
    expect(() => equationsOf({ ...smallPuzzle, blanks: [] })).toThrow("Not a Number Cross puzzle");
    expect(equationsOf(puzzleFrom("small", smallRows))).toHaveLength(3);
  });

  it("finds the one or two equations through a number cell", () => {
    expect(equationsThrough(smallPuzzle, [0, 2]).map((equation) => equation.direction)).toEqual(["across", "down"]);
    expect(equationsThrough(smallPuzzle, threeCell)).toEqual([
      { direction: "down", numbers: [[0, 4], threeCell, [4, 4]], operator: "*" },
    ]);
    expect(equationsThrough(smallPuzzle, [0, 1])).toEqual([]);
  });

  it("makes a bank of the blanks' numbers, smallest first, with repeats", () => {
    expect(bankOf(largePuzzle)).toEqual([2, 18, 23, 32, 42, 53, 54, 85, 86, 91]);
    expect(bankOf(repeatedNumberPuzzle)).toEqual([6, 6]);
  });

  it("reads a puzzle back from its repeat key, refusing anything else", () => {
    expect(puzzleFromRepeatKey(repeatKeyOf(largePuzzle))).toEqual(largePuzzle);
    expect(() => puzzleFromRepeatKey("small ?12*?2=25 ..+.* ..46.?3 ..=.= ..48.72")).toThrow(
      "Not a Number Cross repeat key",
    );
    expect(() => puzzleFromRepeatKey("small ?12*?2=24 ..+.* ..46.?03 ..=.= ..48.72")).toThrow(
      "Not a Number Cross repeat key",
    );
  });

  it("never repeats the same grid and blanks", () => {
    expect(repeatKeyOf(smallPuzzle)).toBe("small ?12*?2=24 ..+.* ..46.?3 ..=.= ..48.72");
    expect(repeatKeyOf({ ...smallPuzzle, blanks: [threeCell] })).toBe("small 12*2=24 ..+.* ..46.?3 ..=.= ..48.72");
  });
});

describe("The size of a day's Number Cross", () => {
  it("is small on Monday and Tuesday, medium from Wednesday to Friday, and large at the weekend", () => {
    const week = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];

    expect(week.map(sizeOn)).toEqual(["small", "small", "medium", "medium", "medium", "large", "large"]);
  });

  it("refuses what isn't a date", () => {
    expect(() => sizeOn("2026-02-30")).toThrow("Not a date");
    expect(() => sizeOn("tomorrow")).toThrow("Not a date");
  });
});

/** A copy of a grid with one square changed. */
function withSquare(grid: readonly (readonly unknown[])[], [row, column]: readonly [number, number], value: unknown) {
  return grid.map((squares, index) =>
    index === row ? squares.map((square, at) => (at === column ? value : square)) : squares,
  );
}
