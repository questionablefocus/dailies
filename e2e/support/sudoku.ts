import { expect, type Page } from "@playwright/test";

import { gameBySlug } from "../../games/catalog";
import type { Move } from "../../games/sudoku/board";
import type { SudokuProgress } from "../../games/sudoku/progress";
import { type Cell, columnOf, type PublicSudokuPuzzle, rowOf } from "../../games/sudoku/puzzle";
import { countSolutions } from "../../generator/sudoku/count-solutions";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";
import { test as base } from "./test";

/** Today's Sudoku as the player's browser sees it, without a solution, and its solution worked out by the test. */
export type DailySudoku = DailyPuzzle<PublicSudokuPuzzle> & { solution: string };

/** Tests that start on today's Sudoku page, knowing today's puzzle and its solution. */
export const test = base.extend<{ today: DailySudoku }>({
  today: async ({ page }, provide) => {
    const date = await todaysDate(page, "sudoku");
    base.skip(date < gameBySlug.sudoku.firstPuzzleDate, "Sudoku has no puzzle before its first day");
    await page.goto("/sudoku");
    await page.waitForLoadState("networkidle");
    const puzzle = await puzzleFor<PublicSudokuPuzzle>(page, "sudoku", date);
    const { first: solution } = countSolutions(puzzle.definition.givens);
    if (!solution) throw new Error("Today's Sudoku has no solution");
    await provide({ ...puzzle, solution });
  },
});

export const feedback = (page: Page) => page.getByRole("status", { name: "Feedback" });
export const result = (page: Page) => page.getByRole("region", { name: "Result" });
export const grid = (page: Page) => page.getByRole("table", { name: "Grid" });

/** A cell's button, found by its position: its label is its content, then "row R, column C", then "clashes" if it does. */
export function cell(page: Page, cellIndex: Cell) {
  return grid(page).getByRole("button", {
    name: new RegExp(`(^|, )row ${rowOf(cellIndex) + 1}, column ${columnOf(cellIndex) + 1}(,|$)`),
  });
}

/** A digit on the number pad. */
export function digitButton(page: Page, digit: number) {
  return page.getByRole("group", { name: /a digit$/ }).getByRole("button", { name: String(digit), exact: true });
}

/**
 * Taps a cell until it's selected (the grid's tab stop), tapping again if the page wasn't hydrated yet. The first empty
 * cell starts selected, even in the server's HTML, so tapping it can't show the page has hydrated: when the cell is
 * already selected, another one is selected first.
 */
export async function select(page: Page, cellIndex: Cell) {
  if ((await cell(page, cellIndex).getAttribute("tabindex")) === "0")
    await tapUntilSelected(page, cellIndex === 0 ? 1 : 0);
  await tapUntilSelected(page, cellIndex);
}

async function tapUntilSelected(page: Page, cellIndex: Cell) {
  await expect(async () => {
    await cell(page, cellIndex).click();
    await expect(cell(page, cellIndex)).toHaveAttribute("tabindex", "0", { timeout: 1_000 });
  }).toPass();
}

/** Selects a cell and taps a digit for it. */
export async function enter(page: Page, cellIndex: Cell, digit: number) {
  await select(page, cellIndex);
  await digitButton(page, digit).click();
}

/** The cells the player fills in. */
export function emptyCells(puzzle: PublicSudokuPuzzle): Cell[] {
  return [...puzzle.givens].flatMap((given, cellIndex) => (given === "0" ? [cellIndex] : []));
}

/** A given cell. */
export function givenCell(puzzle: PublicSudokuPuzzle): Cell {
  return [...puzzle.givens].findIndex((given) => given !== "0");
}

type PlaceMove = Extract<Move, { action: "place" | "note" }>;

/** Moves that fill every empty cell with its solution digit, in order. */
export function solvingMoves(today: DailySudoku): PlaceMove[] {
  return emptyCells(today.definition).map((cellIndex) => ({
    action: "place" as const,
    cell: cellIndex,
    digit: Number(today.solution[cellIndex]),
  }));
}

/** A digit already in the cell's row: placing it there clashes. */
export function clashingDigit(today: DailySudoku, cellIndex: Cell): number {
  const row = rowOf(cellIndex);
  const given = [...today.definition.givens].find((digit, other) => digit !== "0" && rowOf(other) === row);
  if (!given) throw new Error(`Row ${row + 1} has no given`);
  return Number(given);
}

/** Saves progress for today's puzzle through the API, as another tab or device would, then reloads the page. */
export async function playElsewhereAndReload(page: Page, today: DailySudoku, moves: readonly Move[]) {
  const saved = await page.request.put(`/api/v1/games/sudoku/puzzles/${today.date}/play`, {
    data: { progress: { moves }, localDate: today.date },
  });
  if (!saved.ok()) throw new Error(`Saving progress failed: ${saved.status()}`);
  await page.reload();
  await page.waitForLoadState("networkidle");
}

export async function savedMoves(page: Page, date: string): Promise<SudokuProgress["moves"] | undefined> {
  return (await savedProgress<SudokuProgress>(page, "sudoku", date))?.moves;
}

/** Stands in for the Web Share API from the next page load, recording what the page shares. */
export async function recordWebShares(page: Page) {
  await page.addInitScript(() => {
    navigator.share = async (data?: ShareData) => {
      (window as unknown as { shared?: ShareData }).shared = data;
    };
  });
}

/** What the page last shared through the Web Share API. */
export function sharedData(page: Page): Promise<ShareData | undefined> {
  return page.evaluate(() => (window as unknown as { shared?: ShareData }).shared);
}

/** Today's puzzle's permalink, which a share carries. */
export function puzzleUrl(page: Page, today: DailySudoku): string {
  return new URL(`/sudoku/${today.date}`, page.url()).href;
}
