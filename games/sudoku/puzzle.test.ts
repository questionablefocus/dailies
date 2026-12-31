import { describe, expect, it } from "vitest";

import { difficultyOn, parsePuzzle, repeatKeyOf } from "./puzzle";
import { sudokuPuzzle } from "./test-puzzles";

describe("Reading a Sudoku puzzle", () => {
  it("reads givens, a solution and a difficulty", () => {
    expect(parsePuzzle({ ...sudokuPuzzle, extra: "ignored" })).toEqual(sudokuPuzzle);
  });

  it.each([
    ["not an object", "puzzle"],
    ["givens that are too short", { ...sudokuPuzzle, givens: sudokuPuzzle.givens.slice(1) }],
    ["givens with a letter", { ...sudokuPuzzle, givens: `x${sudokuPuzzle.givens.slice(1)}` }],
    ["a solution with an empty cell", { ...sudokuPuzzle, solution: `0${sudokuPuzzle.solution.slice(1)}` }],
    ["a solution that repeats a digit in a column and a box", { ...sudokuPuzzle, solution: "1".repeat(81) }],
    [
      "a solution whose rows are fine but whose columns aren't",
      { ...sudokuPuzzle, givens: "0".repeat(81), solution: "123456789".repeat(9) },
    ],
    [
      "givens that disagree with the solution",
      { ...sudokuPuzzle, givens: `6${sudokuPuzzle.givens.slice(1)}`, solution: sudokuPuzzle.solution },
    ],
    ["givens with no empty cells", { ...sudokuPuzzle, givens: sudokuPuzzle.solution }],
    ["an unknown difficulty", { ...sudokuPuzzle, difficulty: "easy" }],
  ])("refuses %s", (_, definition) => {
    expect(parsePuzzle(definition)).toBeUndefined();
  });

  it("never repeats the same givens", () => {
    expect(repeatKeyOf(sudokuPuzzle)).toBe(sudokuPuzzle.givens);
  });
});

describe("The difficulty of the day's Sudoku", () => {
  it.each([
    ["2026-12-28", "Monday", "medium"],
    ["2026-12-29", "Tuesday", "medium"],
    ["2026-12-30", "Wednesday", "hard"],
    ["2026-12-31", "Thursday", "hard"],
    ["2027-01-01", "Friday", "hard"],
    ["2027-01-02", "Saturday", "expert"],
    ["2027-01-03", "Sunday", "expert"],
  ])("is from the weekday of the date itself: %s, a %s, is %s", (date, _, difficulty) => {
    expect(difficultyOn(date)).toBe(difficulty);
  });

  it.each(["someday", "2026-02-30", "2026-13-01", "+002026-12-30", "2026-12-30T12:00"])(
    "refuses %s, which isn't a day on the calendar",
    (date) => {
      expect(() => difficultyOn(date)).toThrow("Not a date");
    },
  );
});
