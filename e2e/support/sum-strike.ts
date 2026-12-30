import { type Locator, type Page } from "@playwright/test";

import { LIVES } from "../../games/sum-strike/board";
import type { SumStrikeProgress } from "../../games/sum-strike/progress";
import type { Cell, SumStrikePuzzle } from "../../games/sum-strike/puzzle";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";
import { test as base } from "./test";

export type DailySumStrike = DailyPuzzle<SumStrikePuzzle>;

/** Tests that start on today's Sum Strike page, knowing today's puzzle as the player's browser sees it. */
export const test = base.extend<{ today: DailySumStrike }>({
  today: async ({ page }, provide) => {
    await page.goto("/sum-strike");
    await page.waitForLoadState("networkidle");
    await provide(await puzzleFor(page, "sum-strike", await todaysDate(page, "sum-strike")));
  },
});

export const feedback = (page: Page) => page.getByRole("status", { name: "Feedback" });
export const result = (page: Page) => page.getByRole("region", { name: "Result" });
/** The Strike out / Circle switch: checked in Circle mode. */
export const modeSwitch = (page: Page) => page.getByRole("switch", { name: "Strike out Circle mode" });
export const lives = (page: Page, left: number) => page.getByText(`${left} of ${LIVES} lives left`);

/** A cell's button, found by its position: its label is its digit, then "row R, column C", then its state if any. */
export function cell(page: Page, [row, column]: Cell) {
  return page.getByRole("button", { name: new RegExp(`^\\d, row ${row + 1}, column ${column + 1}(,|$)`) });
}

/** A row's target, heading the row: its name is "Row R target T", then how far the row has got. */
export function rowTarget(page: Page, row: number) {
  return page.getByRole("rowheader", { name: new RegExp(`^Row ${row + 1} target `) });
}

/** A column's target, heading the column: its name is "Column C target T", then how far the column has got. */
export function columnTarget(page: Page, column: number) {
  return page.getByRole("columnheader", { name: new RegExp(`^Column ${column + 1} target `) });
}

/** Where an element is on the page, once it is visible. */
export async function boxOf(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} isn't visible`);
  return box;
}

/** The cells the solution strikes out, and the ones it keeps. */
export function cellsOf(puzzle: SumStrikePuzzle): { struck: Cell[]; kept: Cell[] } {
  const cells = puzzle.solution.flatMap((row, rowIndex) =>
    row.map((keep, column) => ({ keep, cell: [rowIndex, column] as Cell })),
  );
  return {
    struck: cells.filter(({ keep }) => !keep).map(({ cell: position }) => position),
    kept: cells.filter(({ keep }) => keep).map(({ cell: position }) => position),
  };
}

export async function tapCells(page: Page, cells: readonly Cell[]) {
  for (const position of cells) {
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await cell(page, position).click();
  }
}

export async function savedMoves(page: Page, date: string): Promise<SumStrikeProgress["moves"] | undefined> {
  return (await savedProgress<SumStrikeProgress>(page, "sum-strike", date))?.moves;
}
