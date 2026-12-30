import { expect } from "@playwright/test";

import { MAX_MOVES } from "../games/sum-strike/progress";
import { progressSaved } from "./support/daily-puzzle";
import { cell, cellsOf, feedback, lives, result, savedMoves, tapCells, test } from "./support/sum-strike";

test("striking out every cell the solution strikes solves the puzzle, and it stays solved after a reload", async ({
  page,
  today,
}) => {
  const { struck } = cellsOf(today.definition);
  const saved = progressSaved(page, today.date);

  await tapCells(page, struck);

  await expect(result(page)).toContainText("Solved without a mistake!");
  await expect(result(page).getByRole("heading", { name: "Solved without a mistake!" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await saved;
  await page.reload();
  await expect(result(page)).toContainText("Solved without a mistake!");
  expect(await savedMoves(page, today.date)).toHaveLength(struck.length);
});

test("a row shows complete once its digits add up to its target", async ({ page, today }) => {
  const { struck } = cellsOf(today.definition);
  const firstRowStrikes = struck.filter(([row]) => row === 0);

  await tapCells(page, firstRowStrikes);

  await expect(page.getByRole("cell", { name: /^Row 1 target \d+, complete$/ })).toBeVisible();
});

test("each row's target is on its left and each column's above it, and the grid fits a 360 px wide phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/sum-strike");
  const rowTarget = await page.getByRole("cell", { name: /^Row 3 target / }).boundingBox();
  const columnTarget = await page.getByRole("cell", { name: /^Column 5 target / }).boundingBox();
  const rowStart = await cell(page, [2, 0]).boundingBox();
  const columnStart = await cell(page, [0, 4]).boundingBox();

  expect(rowTarget!.x + rowTarget!.width).toBeLessThanOrEqual(rowStart!.x);
  expect(Math.abs(rowTarget!.y - rowStart!.y)).toBeLessThan(rowStart!.height / 2);
  expect(columnTarget!.y + columnTarget!.height).toBeLessThanOrEqual(columnStart!.y);
  expect(Math.abs(columnTarget!.x - columnStart!.x)).toBeLessThan(columnStart!.width / 2);
  const grid = await page.getByRole("table", { name: "Grid" }).boundingBox();
  expect(grid!.x).toBeGreaterThanOrEqual(0);
  expect(grid!.x + grid!.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("striking a cell that stays is a mistake: it's kept with a fixed circle and a life is lost", async ({
  page,
  today,
}) => {
  const [keptCell] = cellsOf(today.definition).kept;

  await cell(page, keptCell!).click();

  await expect(feedback(page)).toContainText("That one stays. 2 left");
  await expect(cell(page, keptCell!)).toHaveAccessibleName(/, kept$/);
  await expect(lives(page, 2)).toBeAttached();
});

test("tapping a kept cell again, in either mode, says it stays", async ({ page, today }) => {
  const [keptCell] = cellsOf(today.definition).kept;
  await cell(page, keptCell!).click();

  await cell(page, keptCell!).click();
  await expect(feedback(page)).toContainText("That cell stays: a mistake showed it's kept");

  await page.getByRole("button", { name: "Circle", exact: true }).click();
  await cell(page, keptCell!).click();
  await expect(feedback(page)).toContainText("That cell stays: a mistake showed it's kept");
  await expect(lives(page, 2)).toBeAttached();
});

test("after three mistakes the board locks until the player restarts with three lives", async ({ page, today }) => {
  const kept = cellsOf(today.definition).kept.slice(0, 3);

  await tapCells(page, kept);
  await expect(lives(page, 0)).toBeAttached();
  await expect(cell(page, kept[0]!)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Restart" })).toBeFocused();

  const saved = progressSaved(page, today.date);
  await page.getByRole("button", { name: "Restart" }).click();
  await saved;

  await expect(lives(page, 3)).toBeAttached();
  await expect(cell(page, kept[0]!)).toHaveAccessibleName(/column \d$/);
  await expect(
    page.getByRole("table", { name: "Grid" }).getByRole("button", { name: /row 1, column 1/ }),
  ).toBeFocused();
  expect((await savedMoves(page, today.date))?.at(-1)).toEqual({ action: "restart" });
  await page.reload();
  await expect(lives(page, 3)).toBeAttached();
});

test("a solve after a mistake shows the lives it was solved with", async ({ page, today }) => {
  const { struck, kept } = cellsOf(today.definition);

  await tapCells(page, [kept[0]!, ...struck]);

  await expect(result(page)).toContainText("Solved!");
  await expect(result(page)).not.toContainText("without a mistake");
  await expect(result(page).getByText("2 of 3 lives left")).toBeAttached();
});

test("a solve after a restart isn't counted as without a mistake", async ({ page, today }) => {
  const { struck, kept } = cellsOf(today.definition);

  await tapCells(page, kept.slice(0, 3));
  await page.getByRole("button", { name: "Restart" }).click();
  await tapCells(page, struck);

  await expect(result(page)).toContainText("Solved!");
  await expect(result(page)).not.toContainText("without a mistake");
  await expect(result(page)).toContainText("After 1 restart.");
});

test("circling marks a cell as a note, which can't be struck until it's uncircled", async ({ page, today }) => {
  const [struckCell] = cellsOf(today.definition).struck;

  await page.getByRole("button", { name: "Circle", exact: true }).click();
  await cell(page, struckCell!).click();
  await expect(cell(page, struckCell!)).toHaveAccessibleName(/, circled$/);

  await page.getByRole("button", { name: "Strike out", exact: true }).click();
  await cell(page, struckCell!).click();
  await expect(feedback(page)).toContainText("Uncircle it first");

  await page.getByRole("button", { name: "Circle", exact: true }).click();
  await cell(page, struckCell!).click();
  await page.getByRole("button", { name: "Strike out", exact: true }).click();
  await cell(page, struckCell!).click();
  await expect(cell(page, struckCell!)).toHaveAccessibleName(/, struck out$/);
});

test("moves made offline are saved once the browser is back online", async ({ page, context, today }) => {
  const [struckCell] = cellsOf(today.definition).struck;
  await context.setOffline(true);

  await cell(page, struckCell!).click();
  await expect(cell(page, struckCell!)).toHaveAccessibleName(/, struck out$/);

  const saved = progressSaved(page, today.date);
  await context.setOffline(false);
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([{ action: "strike", cell: struckCell }]);
});

test("on a keyboard, arrow keys move between cells, O and X switch mode, and Enter taps a cell", async ({
  page,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const [keptCell] = cellsOf(today.definition).kept;
  const [row, column] = keptCell!;
  const start: [number, number] = [row, column === 0 ? 1 : column - 1];

  await cell(page, start).focus();
  await page.keyboard.press("o");
  await page.keyboard.press(column === 0 ? "ArrowLeft" : "ArrowRight");
  await expect(cell(page, keptCell!)).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(cell(page, keptCell!)).toHaveAccessibleName(/, circled$/);
  await page.keyboard.press("x");
  await expect(page.getByRole("button", { name: "Strike out", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("a play that has made every move a log can hold says it can't be finished", async ({ page, today }) => {
  const [keptCell] = cellsOf(today.definition).kept;
  const toggling = Array.from({ length: MAX_MOVES }, (_, index) => ({
    action: index % 2 === 0 ? "circle" : "uncircle",
    cell: keptCell,
  }));
  const saved = await page.request.put(`/api/v1/games/sum-strike/puzzles/${today.date}/play`, {
    data: { progress: { moves: toggling }, localDate: today.date },
  });
  expect(saved.ok()).toBe(true);

  await page.reload();

  await expect(page.getByText("This puzzle has reached the move limit and can't be finished today")).toBeVisible();
  await expect(cell(page, keptCell!)).toBeDisabled();
});
