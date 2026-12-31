import { expect } from "@playwright/test";

import { MAX_MOVES } from "../games/sum-strike/progress";
import { boxOf, flushProgressSave, hidePage, progressSaved, saveProgressViaApi } from "./support/daily-puzzle";
import { howToPlaySeen } from "./support/how-to-play";
import {
  cell,
  cellsOf,
  columnTarget,
  feedback,
  lives,
  modeSwitch,
  openSumStrike,
  result,
  rowTarget,
  savedMoves,
  tapCells,
  test,
} from "./support/sum-strike";
import { test as base } from "./support/test";

test("striking out every cell the solution strikes solves the puzzle, and it stays solved after a reload", async ({
  page,
  today,
}) => {
  const { struck } = cellsOf(today.definition);

  const saved = progressSaved(page, today.date);
  await tapCells(page, struck);
  await saved;

  await expect(result(page)).toContainText("Solved without a mistake!");
  await expect(result(page).getByRole("heading", { name: "Solved without a mistake!" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  expect(await savedMoves(page, today.date)).toHaveLength(struck.length);
  await page.reload();
  await expect(result(page)).toContainText("Solved without a mistake!");
});

test("a row shows complete once its digits add up to its target", async ({ page, today }) => {
  const { struck } = cellsOf(today.definition);
  const firstRowStrikes = struck.filter(([row]) => row === 0);

  await tapCells(page, firstRowStrikes);

  await expect(rowTarget(page, 0)).toHaveAccessibleName(/^Row 1 target \d+, complete$/);
});

base("each row's target is on its left and each column's above it", async ({ page }) => {
  await openSumStrike(page);
  const rowStart = await boxOf(cell(page, [2, 0]));
  const rowTargetBox = await boxOf(rowTarget(page, 2));
  const columnStart = await boxOf(cell(page, [0, 4]));
  const columnTargetBox = await boxOf(columnTarget(page, 4));

  expect(rowTargetBox.x + rowTargetBox.width).toBeLessThanOrEqual(rowStart.x);
  expect(Math.abs(rowTargetBox.y - rowStart.y)).toBeLessThan(rowStart.height / 2);
  expect(columnTargetBox.y + columnTargetBox.height).toBeLessThanOrEqual(columnStart.y);
  expect(Math.abs(columnTargetBox.x - columnStart.x)).toBeLessThan(columnStart.width / 2);
});

for (const width of [320, 360]) {
  test(`the grid fits a ${width} px wide phone, centred, and stays put as rows are completed`, async ({
    page,
    today,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    const firstRowStrikes = cellsOf(today.definition).struck.filter(([row]) => row === 0);
    const before = await boxOf(cell(page, [3, 3]));

    await tapCells(page, firstRowStrikes);
    await expect(rowTarget(page, 0)).toHaveAccessibleName(/, complete$/);

    expect((await boxOf(cell(page, [3, 3]))).x).toBe(before.x);
    const grid = await boxOf(page.getByRole("table", { name: "Grid" }));
    expect(grid.x).toBeGreaterThanOrEqual(0);
    expect(Math.abs(grid.x - (width - grid.x - grid.width))).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("on a 360 px wide phone, no message moves the grid", async ({ page, today }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const { struck, kept } = cellsOf(today.definition);
  const gridTop = (await boxOf(cell(page, [3, 3]))).y;
  const expectMessageWithGridInPlace = async (message: string) => {
    await expect(feedback(page)).toHaveText(message);
    expect((await boxOf(cell(page, [3, 3]))).y).toBe(gridTop);
  };

  await tapCells(page, [struck[0]!, struck[0]!]);
  await expectMessageWithGridInPlace("That number is already struck out.");
  await modeSwitch(page).click();
  await cell(page, struck[1]!).click();
  await modeSwitch(page).click();
  await cell(page, struck[1]!).click();
  await expectMessageWithGridInPlace("That number is circled. Uncircle it to strike it out.");
  await cell(page, kept[0]!).click();
  await expectMessageWithGridInPlace("That number stays in. It's circled for you. 2 lives left.");
  await cell(page, kept[0]!).click();
  await expectMessageWithGridInPlace("That number stays in. It can't be changed.");
  await cell(page, kept[1]!).click();
  await expectMessageWithGridInPlace("That number stays in. It's circled for you. 1 life left.");
  await cell(page, kept[2]!).click();
  await expectMessageWithGridInPlace("That number stays in. Out of lives. Restart to try again.");
  await page.getByRole("button", { name: "Restart" }).click();
  await expectMessageWithGridInPlace("Grid cleared. You have 3 lives again.");
});

test("striking a cell that stays is a mistake: it's kept with a fixed circle and a life is lost", async ({
  page,
  today,
}) => {
  const [keptCell] = cellsOf(today.definition).kept;

  await cell(page, keptCell!).click();

  await expect(feedback(page)).toHaveText("That number stays in. It's circled for you. 2 lives left.");
  await expect(cell(page, keptCell!)).toHaveAccessibleName(/, kept$/);
  await expect(lives(page, 2)).toBeAttached();
});

test("tapping a kept cell again, in either mode, says it stays", async ({ page, today }) => {
  const [keptCell] = cellsOf(today.definition).kept;
  await cell(page, keptCell!).click();

  await cell(page, keptCell!).click();
  await expect(feedback(page)).toHaveText("That number stays in. It can't be changed.");

  await modeSwitch(page).click();
  await cell(page, keptCell!).click();
  await expect(feedback(page)).toHaveText("That number stays in. It can't be changed.");
  await expect(lives(page, 2)).toBeAttached();
});

test("after three mistakes the board locks until the player restarts with three lives", async ({ page, today }) => {
  const kept = cellsOf(today.definition).kept.slice(0, 3);

  await tapCells(page, kept);
  await expect(lives(page, 0)).toBeAttached();
  await expect(cell(page, kept[0]!)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Restart" })).toBeFocused();

  await page.getByRole("button", { name: "Restart" }).click();

  await expect(lives(page, 3)).toBeAttached();
  await expect(cell(page, kept[0]!)).toHaveAccessibleName(/column \d$/);
  await expect(
    page.getByRole("table", { name: "Grid" }).getByRole("button", { name: /row 1, column 1/ }),
  ).toBeFocused();
  await flushProgressSave(page, today.date);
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

  await modeSwitch(page).click();
  await cell(page, struckCell!).click();
  await expect(cell(page, struckCell!)).toHaveAccessibleName(/, circled$/);

  await modeSwitch(page).click();
  await cell(page, struckCell!).click();
  await expect(feedback(page)).toHaveText("That number is circled. Uncircle it to strike it out.");

  await modeSwitch(page).click();
  await cell(page, struckCell!).click();
  await modeSwitch(page).click();
  await cell(page, struckCell!).click();
  await expect(cell(page, struckCell!)).toHaveAccessibleName(/, struck out$/);
});

test("pressing either half of the Strike out / Circle switch flips it", async ({ page, today: _today }) => {
  await expect(modeSwitch(page)).not.toBeChecked();

  await modeSwitch(page).getByText("Strike out").click();
  await expect(modeSwitch(page)).toBeChecked();
  await modeSwitch(page).getByText("Strike out").click();
  await expect(modeSwitch(page)).not.toBeChecked();
  await modeSwitch(page).getByText("Circle").click();
  await expect(modeSwitch(page)).toBeChecked();
  await modeSwitch(page).getByText("Circle").click();
  await expect(modeSwitch(page)).not.toBeChecked();
});

test("the third mistake says the player is out of lives and can restart", async ({ page, today }) => {
  const kept = cellsOf(today.definition).kept.slice(0, 3);

  await tapCells(page, kept);

  await expect(feedback(page)).toHaveText("That number stays in. Out of lives. Restart to try again.");
});

test("when two devices make different strikes, the second snaps to what was saved first", async ({
  page,
  context,
  browser,
  baseURL,
  extraHTTPHeaders,
  today,
}) => {
  const [firstStrike, secondStrike] = cellsOf(today.definition).struck;
  const otherDevice = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    storageState: howToPlaySeen(baseURL!),
  });
  try {
    await otherDevice.addCookies(await context.cookies());
    const otherTab = await otherDevice.newPage();
    await openSumStrike(otherTab);

    await cell(page, firstStrike!).click();
    await flushProgressSave(page, today.date);

    const refused = otherTab.waitForResponse(
      (response) => response.url().endsWith("/play") && response.status() === 409,
    );
    await cell(otherTab, secondStrike!).click();
    await hidePage(otherTab);
    await refused;

    await expect(cell(otherTab, firstStrike!)).toHaveAccessibleName(/, struck out$/);
    await expect(cell(otherTab, secondStrike!)).not.toHaveAccessibleName(/, struck out$/);
    expect(await savedMoves(page, today.date)).toEqual([{ action: "strike", cell: firstStrike }]);
  } finally {
    await otherDevice.close();
  }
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
  await expect(modeSwitch(page)).toBeChecked();
  await page.keyboard.press("x");
  await expect(modeSwitch(page)).not.toBeChecked();
});

test("a play that has made every move a log can hold says it can't be finished", async ({ page, today }) => {
  const [keptCell] = cellsOf(today.definition).kept;
  const toggling = Array.from({ length: MAX_MOVES }, (_, index) => ({
    action: index % 2 === 0 ? "circle" : "uncircle",
    cell: keptCell,
  }));
  await saveProgressViaApi(page, "sum-strike", today.date, { moves: toggling });

  await page.reload();

  await expect(page.getByText("This puzzle has reached the move limit and can't be finished today")).toBeVisible();
  await expect(cell(page, keptCell!)).toBeDisabled();
});
