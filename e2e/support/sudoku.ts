import { expect, type Page } from "@playwright/test";

import { gameBySlug } from "../../games/catalog";
import type { Move } from "../../games/sudoku/board";
import type { SudokuProgress } from "../../games/sudoku/progress";
import { type Cell, columnOf, type PublicSudokuPuzzle, rowOf } from "../../games/sudoku/puzzle";
import { countSolutions } from "../../generator/sudoku/count-solutions";
import { type DailyPuzzle, puzzleFor, savedProgress, saveProgressViaApi, todaysDate } from "./daily-puzzle";
import { test as base } from "./test";

/** Today's Sudoku as the player's browser sees it, without a solution, and its solution worked out by the test. */
export type DailySudoku = DailyPuzzle<PublicSudokuPuzzle> & { solution: string };

/** Tests that start on today's Sudoku page, knowing today's puzzle and its solution. */
export const test = base.extend<{ today: DailySudoku }>({
  today: async ({ page }, provide) => {
    const date = await todaysDate(page, "sudoku");
    base.skip(date < gameBySlug.sudoku.firstPuzzleDate, "Sudoku has no puzzle before its first day");
    await openSudoku(page);
    await provide(await sudokuPuzzle(page, date));
  },
});

export async function openSudoku(page: Page, path = "/sudoku") {
  await page.goto(path);
  await waitUntilSudokuReady(page);
}

export async function waitUntilSudokuReady(page: Page) {
  const playable = digitButton(page, 1);
  const finished = result(page).or(page.getByText("move limit"));
  await expect(playable.or(finished)).toBeVisible();
  if (await playable.isVisible()) {
    await expect(playable).toBeEnabled();
  }
}

export async function sudokuPuzzle(page: Page, date: string): Promise<DailySudoku> {
  const puzzle = await puzzleFor<PublicSudokuPuzzle>(page, "sudoku", date);
  const { first: solution } = countSolutions(puzzle.definition.givens);
  if (!solution) throw new Error("Today's Sudoku has no solution");
  return { ...puzzle, solution };
}

export const feedback = (page: Page) => page.getByRole("status", { name: "Feedback" });
export const result = (page: Page) => page.getByRole("region", { name: "Result" });
export const grid = (page: Page) => page.getByRole("table", { name: "Grid" });

/** A cell's button, found by its position: its label is its content, then "row R, column C", then "clashes" if it does. */
export function cell(page: Page, cellIndex: Cell) {
  return grid(page).getByRole("button", {
    name: new RegExp(`(^|, )row ${rowOf(cellIndex) + 1}, column ${columnOf(cellIndex) + 1}(,|$)`),
  });
}

/** A note's digit in a cell, drawn for sight only (the cell's name reads its notes out): its third of the cell. */
export function noteIn(page: Page, cellIndex: Cell, digit: number) {
  return cell(page, cellIndex).getByText(String(digit), { exact: true });
}

/** A digit on the number pad. */
export function digitButton(page: Page, digit: number) {
  return page.getByRole("group", { name: /a digit$/ }).getByRole("button", { name: String(digit), exact: true });
}

/** Selects a cell in the hydrated grid. */
export async function select(page: Page, cellIndex: Cell) {
  await cell(page, cellIndex).click();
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
  await saveProgressViaApi(page, "sudoku", today.date, { moves });
  await page.reload();
  await waitUntilSudokuReady(page);
}

export async function savedMoves(page: Page, date: string): Promise<SudokuProgress["moves"] | undefined> {
  return (await savedProgress<SudokuProgress>(page, "sudoku", date))?.moves;
}

/** Today's puzzle's permalink, which a share carries. */
export function puzzleUrl(page: Page, today: DailySudoku): string {
  return new URL(`/sudoku/${today.date}`, page.url()).href;
}
