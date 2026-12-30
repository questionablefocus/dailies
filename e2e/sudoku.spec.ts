import { expect } from "@playwright/test";

import { MAX_MOVES } from "../games/sudoku/progress";
import { progressSaved } from "./support/daily-puzzle";
import {
  cell,
  clashingDigit,
  digitButton,
  emptyCells,
  enter,
  feedback,
  givenCell,
  grid,
  playElsewhereAndReload,
  result,
  savedMoves,
  select,
  solvingMoves,
  test,
} from "./support/sudoku";

test("filling in cells with the number pad saves them, and the last one solves the puzzle", async ({ page, today }) => {
  const moves = solvingMoves(today);
  const [first, second] = moves;

  await enter(page, first!.cell, first!.digit);
  await enter(page, second!.cell, second!.digit);
  await expect(cell(page, second!.cell)).toHaveAccessibleName(new RegExp(`^${second!.digit}, row `));
  await expect.poll(async () => (await savedMoves(page, today.date))?.length).toBe(2);

  await playElsewhereAndReload(page, today, moves.slice(0, -1));
  const last = moves.at(-1)!;
  await enter(page, last.cell, last.digit);

  await expect(result(page)).toContainText("Solved!");
  await expect(result(page).getByRole("heading", { name: "Solved!" })).toBeFocused();
  await expect(cell(page, last.cell)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await page.reload();
  await expect(result(page)).toContainText("Solved!");
});

test("a digit already in its row shows as a clash until it's cleared", async ({ page, today }) => {
  const [target] = emptyCells(today.definition);
  const digit = clashingDigit(today, target!);

  await enter(page, target!, digit);

  await expect(cell(page, target!)).toHaveAccessibleName(new RegExp(`^${digit}, row .*, clashes$`));
  await expect(feedback(page)).toContainText("That digit is already in its row");

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, row \d, column \d$/);
});

test("a given can't be changed", async ({ page, today }) => {
  await enter(page, givenCell(today.definition), 1);

  await expect(feedback(page)).toContainText("That digit is given: it can't be changed");
});

test("notes pencil digits into an empty cell, and stay under a digit placed over them", async ({ page, today }) => {
  const [target] = emptyCells(today.definition);
  await select(page, target!);
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Notes", exact: true })).toHaveAttribute("aria-pressed", "true");

  await digitButton(page, 3).click();
  await digitButton(page, 7).click();
  await digitButton(page, 3).click();
  await digitButton(page, 1).click();
  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, notes 1 7, row /);

  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await digitButton(page, 7).click();
  await expect(cell(page, target!)).toHaveAccessibleName(/^7, row /);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, notes 1 7, row /);
});

test("undo takes back the last move, one at a time", async ({ page, today }) => {
  const [first, second] = solvingMoves(today);
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeDisabled();

  await enter(page, first!.cell, first!.digit);
  await enter(page, second!.cell, second!.digit);
  await undo.click();

  await expect(cell(page, second!.cell)).toHaveAccessibleName(/^empty, /);
  await expect(cell(page, first!.cell)).toHaveAccessibleName(new RegExp(`^${first!.digit}, `));
  await undo.click();
  await expect(cell(page, first!.cell)).toHaveAccessibleName(/^empty, /);
  await expect(undo).toBeDisabled();
  await expect.poll(async () => (await savedMoves(page, today.date))?.at(-1)).toEqual({ action: "undo" });
});

test("on a keyboard, arrows move between cells, digits fill them in, N toggles notes and Backspace clears", async ({
  page,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const empty = emptyCells(today.definition);
  const [target] = empty;
  const neighbour = target! % 9 === 0 ? target! + 1 : target! - 1;
  await cell(page, neighbour).focus();

  await page.keyboard.press(target! % 9 === 0 ? "ArrowLeft" : "ArrowRight");
  await expect(cell(page, target!)).toBeFocused();
  await page.keyboard.press("n");
  await page.keyboard.press("2");
  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, notes 2, row /);
  await page.keyboard.press("N");
  await page.keyboard.press("5");
  await expect(cell(page, target!)).toHaveAccessibleName(/^5, row /);
  await page.keyboard.press("Backspace");
  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, notes 2, row /);
  await page.keyboard.press("6");
  await page.keyboard.press("Delete");
  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, notes 2, row /);
});

test("the grid is one tab stop, on the selected cell, and arrows outside it leave the selection alone", async ({
  page,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const [target] = emptyCells(today.definition);
  await select(page, target!);
  await page.getByRole("button", { name: "How to play" }).focus();

  await page.keyboard.press("Tab");
  await expect(cell(page, target!)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(digitButton(page, 1)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+Tab");

  await expect(cell(page, target!)).toBeFocused();
  await expect(grid(page).locator('[tabindex="0"]')).toHaveCount(1);
});

test("the grid and number pad fit a 360 px wide phone", async ({ page, today: _today }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload();

  const gridBox = await grid(page).boundingBox();
  const padBox = await page.getByRole("group", { name: /a digit$/ }).boundingBox();
  expect(gridBox!.x).toBeGreaterThanOrEqual(0);
  expect(gridBox!.x + gridBox!.width).toBeLessThanOrEqual(360);
  expect(padBox!.x + padBox!.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("moves made offline are saved once the browser is back online", async ({ page, context, today }) => {
  const [first] = solvingMoves(today);
  await context.setOffline(true);

  await enter(page, first!.cell, first!.digit);
  await expect(cell(page, first!.cell)).toHaveAccessibleName(new RegExp(`^${first!.digit}, `));

  const saved = progressSaved(page, today.date);
  await context.setOffline(false);
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([first]);
});

test("a play that has made every move a log can hold says it can't be finished", async ({ page, today }) => {
  const [target] = emptyCells(today.definition);
  const toggling = Array.from({ length: MAX_MOVES }, () => ({ action: "note" as const, cell: target!, digit: 1 }));

  await playElsewhereAndReload(page, today, toggling);

  await expect(page.getByText("This puzzle has reached the move limit and can't be finished today")).toBeVisible();
  await expect(cell(page, target!)).toBeDisabled();
});

test("How to play explains filling in, notes and the keyboard", async ({ page, today: _today }) => {
  const dialog = page.getByRole("dialog", { name: "How to play Sudoku" });

  // Press again if the page wasn't hydrated yet.
  await expect(async () => {
    await page.getByRole("button", { name: "How to play" }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(dialog).toContainText("each 3×3 box holds every digit once");
  await expect(dialog).toContainText("N turns Notes on and off");
});
