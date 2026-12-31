import { expect, type Page } from "@playwright/test";

import { gameBySlug } from "../../games/catalog";
import type { Move } from "../../games/number-cross/board";
import type { NumberCrossProgress } from "../../games/number-cross/progress";
import { type Cell, numberAt, type NumberCrossPuzzle } from "../../games/number-cross/puzzle";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";
import { test as base } from "./test";

export type DailyNumberCross = DailyPuzzle<NumberCrossPuzzle>;

/** Tests that start on today's Number Cross page, knowing today's puzzle as the player's browser sees it. */
export const test = base.extend<{ today: DailyNumberCross }>({
  today: async ({ page }, provide) => {
    const date = await todaysDate(page, "number-cross");
    base.skip(date < gameBySlug["number-cross"].firstPuzzleDate, "Number Cross has no puzzle before its first day");
    await page.goto("/number-cross");
    await page.waitForLoadState("networkidle");
    await provide(await puzzleFor<NumberCrossPuzzle>(page, "number-cross", date));
  },
});

export const feedback = (page: Page) => page.getByRole("status", { name: "Feedback" });
export const result = (page: Page) => page.getByRole("region", { name: "Result" });
export const grid = (page: Page) => page.getByRole("group", { name: "Grid" });
export const bank = (page: Page) => page.getByRole("group", { name: "Numbers to place" });
export const lives = (page: Page, left: number) => page.getByText(`${left} of 3 lives left`);

/** A number square, found by its position: its name starts "Row R, column C,". */
export function square(page: Page, [row, column]: Cell) {
  return grid(page).getByRole("button", { name: new RegExp(`^Row ${row + 1}, column ${column + 1},`) });
}

/** The first unused copy of a number in the bank (its name is the number, then "ruled out here" if it is). */
export function bankNumber(page: Page, number: number) {
  return bank(page)
    .getByRole("button", { name: new RegExp(`^${number}(, ruled out here)?$`) })
    .first();
}

/**
 * Taps a square until it's chosen (the grid's tab stop), tapping again if the page wasn't hydrated yet. The first
 * empty square takes Tab focus even in the server's HTML, so when the square already does, another one is chosen first.
 */
export async function choose(page: Page, puzzle: NumberCrossPuzzle, cell: Cell) {
  if ((await square(page, cell).getAttribute("tabindex")) === "0") {
    const other =
      puzzle.blanks.find((blank) => blank[0] !== cell[0] || blank[1] !== cell[1]) ?? numberCellsOf(puzzle)[0]!;
    await tapUntilChosen(page, other);
  }
  await tapUntilChosen(page, cell);
}

async function tapUntilChosen(page: Page, cell: Cell) {
  await expect(async () => {
    await square(page, cell).click();
    await expect(square(page, cell)).toHaveAttribute("tabindex", "0", { timeout: 1_000 });
  }).toPass();
}

/** Chooses a square, then taps a number in the bank for it. */
export async function place(page: Page, puzzle: NumberCrossPuzzle, cell: Cell, number: number) {
  await choose(page, puzzle, cell);
  await bankNumber(page, number).click();
}

/** Every blank given its own number, in the order the puzzle lists them: a solve. */
export function solvingMoves(puzzle: NumberCrossPuzzle): Extract<Move, { action: "place" }>[] {
  return puzzle.blanks.map((cell) => ({ action: "place", cell, number: numberAt(puzzle, cell) }));
}

/** Wrong numbers to try: blanks with a bank number that isn't theirs, each pair once. */
export function mistakes(puzzle: NumberCrossPuzzle, count: number): Extract<Move, { action: "place" }>[] {
  const numbers = [...new Set(puzzle.blanks.map((cell) => numberAt(puzzle, cell)))];
  return puzzle.blanks
    .flatMap((cell) =>
      numbers
        .filter((number) => number !== numberAt(puzzle, cell))
        .map((number) => ({ action: "place" as const, cell, number })),
    )
    .slice(0, count);
}

function numberCellsOf(puzzle: NumberCrossPuzzle): Cell[] {
  return puzzle.grid.flatMap((squares, row) =>
    squares.flatMap((value, column): Cell[] => (typeof value === "number" ? [[row, column]] : [])),
  );
}

export async function savedMoves(page: Page, date: string): Promise<NumberCrossProgress["moves"] | undefined> {
  return (await savedProgress<NumberCrossProgress>(page, "number-cross", date))?.moves;
}
