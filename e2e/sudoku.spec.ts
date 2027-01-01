import { expect } from "@playwright/test";

import { MAX_MOVES } from "../games/sudoku/progress";
import { difficultyName } from "../games/sudoku/share";
import {
  boxOf,
  centreOf,
  expectTextInside,
  flushProgressSave,
  fontSizeOf,
  hidePage,
  inkSizeOf,
  progressSaved,
} from "./support/daily-puzzle";
import { howToPlaySeen } from "./support/how-to-play";
import { recordWebShares, sharedData } from "./support/share";
import {
  cell,
  clashingDigit,
  digitButton,
  emptyCells,
  enter,
  feedback,
  givenCell,
  grid,
  noteIn,
  openSudoku,
  playElsewhereAndReload,
  puzzleUrl,
  result,
  savedMoves,
  select,
  solvingMoves,
  test,
} from "./support/sudoku";

test("filling in cells with the number pad saves them", async ({ page, today }) => {
  const [first, second] = solvingMoves(today);

  await enter(page, first!.cell, first!.digit);
  await enter(page, second!.cell, second!.digit);
  await expect(cell(page, second!.cell)).toHaveAccessibleName(new RegExp(`^${second!.digit}, row `));

  await flushProgressSave(page, today.date);
  expect(await savedMoves(page, today.date)).toHaveLength(2);
});

test("placing the last digit solves the puzzle, shares the result, and stays solved after a reload", async ({
  page,
  today,
}) => {
  const moves = solvingMoves(today);
  await recordWebShares(page);
  await playElsewhereAndReload(page, today, moves.slice(0, -1));
  const last = moves.at(-1)!;

  const saved = progressSaved(page, today.date);
  await enter(page, last.cell, last.digit);
  await saved;

  await expect(result(page)).toContainText("Solved!");
  await expect(result(page).getByRole("heading", { name: "Solved!" })).toBeFocused();
  await expect(cell(page, last.cell)).toBeDisabled();
  await page.getByRole("button", { name: "Share" }).click();
  await expect
    .poll(() => sharedData(page))
    .toEqual({
      text: `Sudoku #${today.number} · ${difficultyName(today.definition.difficulty)} ✅`,
      url: puzzleUrl(page, today),
    });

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
  await expect(feedback(page)).toHaveText("");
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

test("each note keeps its own place in the cell, 1 top left, 5 in the centre and 9 bottom right", async ({
  page,
  today,
}) => {
  const [target] = emptyCells(today.definition);
  await select(page, target!);
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await digitButton(page, 1).click();
  await digitButton(page, 9).click();
  const one = await boxOf(noteIn(page, target!, 1));
  const nine = await boxOf(noteIn(page, target!, 9));

  await digitButton(page, 5).click();

  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, notes 1 5 9, row /);
  expect(await boxOf(noteIn(page, target!, 1))).toEqual(one);
  expect(await boxOf(noteIn(page, target!, 9))).toEqual(nine);
  const cellBox = await boxOf(cell(page, target!));
  const five = await boxOf(noteIn(page, target!, 5));
  expect(Math.abs(centreOf(five).x - centreOf(cellBox).x)).toBeLessThanOrEqual(1);
  expect(Math.abs(centreOf(five).y - centreOf(cellBox).y)).toBeLessThanOrEqual(1);
  expect(one.x + one.width).toBeLessThanOrEqual(five.x);
  expect(one.y + one.height).toBeLessThanOrEqual(five.y);
  expect(five.x + five.width).toBeLessThanOrEqual(nine.x);
  expect(five.y + five.height).toBeLessThanOrEqual(nine.y);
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
  await flushProgressSave(page, today.date);
  expect((await savedMoves(page, today.date))?.at(-1)).toEqual({ action: "undo" });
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
});

for (const width of [320, 360, 375]) {
  test(`the grid and number pad fit a ${width} px wide phone, centred, with every digit inside its square, and a message doesn't move them`, async ({
    page,
    today,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.reload();
    await expect(digitButton(page, 1)).toBeEnabled();
    const [target] = emptyCells(today.definition);
    const gridBefore = await boxOf(grid(page));
    const padBefore = await boxOf(page.getByRole("group", { name: /a digit$/ }));

    expect(Math.abs(gridBefore.x - (width - gridBefore.x - gridBefore.width))).toBeLessThanOrEqual(2);
    expect(gridBefore.x).toBeGreaterThanOrEqual(0);
    expect(padBefore.x + padBefore.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expectTextInside(cell(page, givenCell(today.definition)));
    await expectTextInside(digitButton(page, 1));

    // The longest message a move can raise, wrapped over two lines on a phone.
    await enter(page, target!, clashingDigit(today, target!));
    await expect(feedback(page)).toContainText("That digit is already in its");
    expect((await boxOf(grid(page))).y).toBe(gridBefore.y);
  });
}

test("zoomed in to 150% on a 375 px phone, digits stay at least 20 px and a full cell of notes fits its rows", async ({
  page,
  today,
}) => {
  await page.setViewportSize({ width: 250, height: 740 });
  await page.reload();
  await expect(digitButton(page, 1)).toBeEnabled();
  const [target] = emptyCells(today.definition);

  expect(await fontSizeOf(cell(page, givenCell(today.definition)).locator("span"))).toBeGreaterThanOrEqual(20);
  await select(page, target!);
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  for (const digit of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    // oxlint-disable-next-line no-await-in-loop -- notes are tapped in one after another
    await digitButton(page, digit).click();
  }

  await expect(cell(page, target!)).toHaveAccessibleName(/^empty, notes 1 2 3 4 5 6 7 8 9, row /);
  const third = (await boxOf(cell(page, target!))).height / 3;
  const inks = await Promise.all([1, 5, 9].map((digit) => inkSizeOf(noteIn(page, target!, digit))));
  for (const ink of inks) {
    expect(ink.height).toBeLessThanOrEqual(third);
    expect(ink.width).toBeLessThanOrEqual(third);
  }
});

test("when two devices make different moves, the second snaps to what was saved first", async ({
  page,
  context,
  browser,
  baseURL,
  extraHTTPHeaders,
  today,
}) => {
  const [firstMove, secondMove] = solvingMoves(today);
  const otherDevice = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    storageState: howToPlaySeen(baseURL!),
  });
  try {
    await otherDevice.addCookies(await context.cookies());
    const otherTab = await otherDevice.newPage();
    await openSudoku(otherTab);

    await enter(page, firstMove!.cell, firstMove!.digit);
    await flushProgressSave(page, today.date);

    const refused = otherTab.waitForResponse(
      (response) => response.url().endsWith("/play") && response.status() === 409,
    );
    await enter(otherTab, secondMove!.cell, secondMove!.digit);
    await hidePage(otherTab);
    await refused;

    await expect(cell(otherTab, firstMove!.cell)).toHaveAccessibleName(new RegExp(`^${firstMove!.digit}, `));
    await expect(cell(otherTab, secondMove!.cell)).toHaveAccessibleName(/^empty, /);
    expect(await savedMoves(page, today.date)).toEqual([firstMove]);
  } finally {
    await otherDevice.close();
  }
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

  await page.getByRole("button", { name: "How to play" }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("each 3×3 box holds every digit once");
  await expect(dialog).toContainText("N turns Notes on and off");
});
