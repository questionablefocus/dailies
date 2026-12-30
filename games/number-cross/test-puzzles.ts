import type { Move } from "./board";
import type { Cell, NumberCrossPuzzle, Size, Square } from "./puzzle";

/**
 * A puzzle from rows of space-separated squares: `.` for an empty square, a number, an operator or `=`, and `?` before
 * a blank's number.
 */
export function puzzleFrom(size: Size, rows: readonly string[]): NumberCrossPuzzle {
  const blanks: Cell[] = [];
  const grid = rows.map((row, rowIndex) =>
    row.split(" ").map((token, column): Square => {
      if (token === ".") return null;
      if (token.startsWith("?")) blanks.push([rowIndex, column]);
      const number = Number(token.replace("?", ""));
      return Number.isNaN(number) ? (token as Square) : number;
    }),
  );
  return { size, grid, blanks };
}

/** The plan's Small example: `? + 46 = 48` gives 2, `24 × ? = 72` gives 3, and that leaves 12 for `? × 2 = 24`. */
export const smallRows = ["?12 * ?2 = 24", ". . + . *", ". . 46 . ?3", ". . = . =", ". . 48 . 72"];
export const smallPuzzle = puzzleFrom("small", smallRows);

/** A blank in the Small example, with its number and one that's wrong there but in the bank. */
export const twelveCell: Cell = [0, 0];
export const twoCell: Cell = [0, 2];
export const threeCell: Cell = [2, 4];

/** The plan's Large example: ten blanks, bank 2 18 23 32 42 53 54 85 86 91. */
export const largePuzzle = puzzleFrom("large", [
  ". . . . ?42 + 43 = ?85",
  ". . . . - . . . -",
  ". . ?53 + 15 = 68 . ?18",
  ". . + . = . + . =",
  "?54 / ?2 = 27 . ?23 . 67",
  "+ . = . . . = . .",
  "?32 + 55 = 87 . ?91 . .",
  "= . . . . . . . .",
  "?86 . . . . . . . .",
]);

/** Both blanks hold 6, so the bank is 6, 6. */
export const repeatedNumberPuzzle = puzzleFrom("small", [
  "?6 + ?6 = 12",
  "* . . . -",
  "2 . . . 5",
  "= . . . =",
  "12 . . . 7",
]);

export const place = (cell: Cell, number: number): Move => ({ action: "place", cell, number });
export const restart: Move = { action: "restart" };

/** Every blank of a puzzle given its own number: a solve, in the order the blanks are listed. */
export function solve(puzzle: NumberCrossPuzzle): Move[] {
  return puzzle.blanks.map((cell) => place(cell, puzzle.grid[cell[0]]![cell[1]] as number));
}

/** Three wrong numbers on the Small example: every life lost. */
export const threeMistakes: Move[] = [place(twelveCell, 2), place(twelveCell, 3), place(twoCell, 12)];
