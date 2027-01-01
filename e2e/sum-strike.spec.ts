import { expect, type Locator } from "@playwright/test";

import { MAX_MOVES } from "../games/sum-strike/progress";
import { targetsOf } from "../games/sum-strike/puzzle";
import {
  boxOf,
  contrastOf,
  expectTextInside,
  flushProgressSave,
  fontSizeOf,
  hidePage,
  inkBoxOf,
  progressSaved,
  saveProgressViaApi,
} from "./support/daily-puzzle";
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
  strikesInRow,
  tapCells,
  test,
  twoDigitLines,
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

// 250 px is a 375 px phone zoomed to 150%.
for (const width of [250, 320, 360, 375]) {
  test(`the grid fits a ${width} px wide phone, centred, with a digit and two-digit targets inside their squares, and stays put as lines are completed`, async ({
    page,
    today,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    const { row, column } = twoDigitLines(today.definition);
    const before = await boxOf(cell(page, [3, 3]));

    await tapCells(page, row.strikes);
    await expect(rowTarget(page, row.index)).toHaveAccessibleName(/, complete$/);

    expect((await boxOf(cell(page, [3, 3]))).x).toBe(before.x);
    const grid = await boxOf(page.getByRole("table", { name: "Grid" }));
    expect(grid.x).toBeGreaterThanOrEqual(0);
    expect(Math.abs(grid.x - (width - grid.x - grid.width))).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expectTextInside(cell(page, [3, 3]));
    await expectTextInside(rowTarget(page, row.index));
    await expectTextInside(columnTarget(page, column.index));
  });
}

// Zooming in narrows the page, but never shrinks the digits below 20 px.
for (const { width, digitAtLeast, targetAtLeast } of [
  { width: 250, digitAtLeast: 20, targetAtLeast: 14 },
  { width: 320, digitAtLeast: 21, targetAtLeast: 16 },
]) {
  test(`on a ${width} px wide page, the digits are at least ${digitAtLeast} px and bold, with targets almost as large`, async ({
    page,
    today: _today,
  }) => {
    await page.setViewportSize({ width, height: 740 });

    expect(await fontSizeOf(cell(page, [3, 3]))).toBeGreaterThanOrEqual(digitAtLeast);
    await expect(cell(page, [3, 3])).toHaveCSS("font-weight", "700");
    expect(await fontSizeOf(rowTarget(page, 3))).toBeGreaterThanOrEqual(targetAtLeast);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

// A larger default font (24 px, as a player with poorer eyesight might set) grows the text, but rows stay a cell tall.
for (const width of [250, 320]) {
  test(`with a 24 px default font at ${width} px, rows are one cell tall, row targets sit on their row's line, and the grid fits`, async ({
    page,
    today,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addStyleTag({ content: "html { font-size: 24px; }" });
    const { row, column } = twoDigitLines(today.definition);
    const lastCell = cell(page, [row.index, 6]);

    const [target, cellBox] = await Promise.all([boxOf(rowTarget(page, row.index)), boxOf(lastCell)]);
    expect(Math.abs(target.height - cellBox.height)).toBeLessThanOrEqual(0.5);
    const [targetInk, digitInk] = await Promise.all([inkBoxOf(rowTarget(page, row.index)), inkBoxOf(lastCell)]);
    // The target's line ends where the digits' lines do, so the baselines differ only by a font-dependent fraction of
    // the difference in size (0.7 px on macOS, 1.2 px on CI's Linux font), within inkBoxOf's pixel of slack.
    expect(Math.abs(targetInk.y + targetInk.height - (digitInk.y + digitInk.height))).toBeLessThanOrEqual(1.5);
    const [grid, main] = await Promise.all([
      boxOf(page.getByRole("table", { name: "Grid" })),
      boxOf(page.getByRole("main")),
    ]);
    expect(grid.x).toBeGreaterThanOrEqual(main.x);
    expect(grid.x + grid.width).toBeLessThanOrEqual(main.x + main.width);
    await expectTextInside(cell(page, [3, 3]));
    await expectTextInside(rowTarget(page, row.index));
    await expectTextInside(columnTarget(page, column.index));
  });
}

test("a met target turns green with no tick, is announced as complete, and differs from an unmet one by weight as well", async ({
  page,
  today,
}) => {
  await tapCells(page, strikesInRow(today.definition, 0));

  const met = rowTarget(page, 0);
  const unmet = rowTarget(page, 1);
  await expect(met).toHaveAccessibleName(/, complete$/);
  await expect(unmet).toHaveAccessibleName(/ so far$/);
  await expect(met).toHaveText(String(targetsOf(today.definition).rows[0]));
  const [metLook, unmetLook] = await Promise.all([met.evaluate(textLookOf), unmet.evaluate(textLookOf)]);
  expect(isGreen(metLook.colour), `${JSON.stringify(metLook.colour)} is green`).toBe(true);
  expect(isGreen(unmetLook.colour), `${JSON.stringify(unmetLook.colour)} isn't green`).toBe(false);
  expect(metLook.fontWeight).not.toBe(unmetLook.fontWeight);
  expect(await contrastOf(met, { throughTransparent: true })).toBeGreaterThanOrEqual(4.5);
});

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
  await expectMessageWithGridInPlace("Grid cleared. 3 lives.");
});

test("striking a cell that stays is a mistake: it's circled for the player and a life is lost", async ({
  page,
  today,
}) => {
  const [keptCell] = cellsOf(today.definition).kept;

  await cell(page, keptCell!).click();

  await expect(feedback(page)).toHaveText("That number stays in. It's circled for you. 2 lives left.");
  await expect(cell(page, keptCell!)).toHaveAccessibleName(/, circled for you$/);
  await expect(lives(page, 2)).toBeAttached();
});

test("a number circled after a mistake looks like one the player circled", async ({ page, today }) => {
  const [keptByMistake, circledByPlayer] = cellsOf(today.definition).kept;

  await cell(page, keptByMistake!).click();
  await modeSwitch(page).click();
  await cell(page, circledByPlayer!).click();

  await expect(cell(page, circledByPlayer!)).toHaveAccessibleName(/, circled$/);
  expect(await circleLookOf(cell(page, keptByMistake!))).toEqual(await circleLookOf(cell(page, circledByPlayer!)));
});

// A struck digit's muted grey is 3:1, enough only for large text: bold and at least 14 pt (18.67 px). A larger default
// font (24 px, as a player with poorer eyesight might set) widens the row targets' floor, but mustn't shrink the digit.
for (const { width, defaultFont } of [
  { width: 375, defaultFont: 16 },
  { width: 250, defaultFont: 16 },
  { width: 250, defaultFont: 12 },
  { width: 250, defaultFont: 24 },
  { width: 320, defaultFont: 24 },
]) {
  test(`at ${width} px with a ${defaultFont} px default font, a struck number recedes behind open ones, but its digit stays readable as large text`, async ({
    page,
    today,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addStyleTag({ content: `html { font-size: ${defaultFont}px; }` });
    const [struckCell] = cellsOf(today.definition).struck;
    const [openCell] = cellsOf(today.definition).kept;
    const [row, column] = struckCell!;

    await cell(page, struckCell!).click();

    const struck = cell(page, struckCell!);
    await expect(struck).toHaveAccessibleName(/, struck out$/);
    await expect(struck).toHaveText(String(today.definition.grid[row]![column]));
    await expectTextInside(struck);
    await expect(struck).toHaveCSS("font-weight", "700");
    expect(await fontSizeOf(struck)).toBeGreaterThanOrEqual(LARGE_BOLD_TEXT_PX);
    const struckContrast = await contrastOf(struck);
    expect(struckContrast).toBeGreaterThanOrEqual(3);
    expect(struckContrast).toBeLessThan((await contrastOf(cell(page, openCell!))) / 4);
  });
}

// Where seven digits can't all be large text (a column under 199 px), the cells don't grow for them, so the row
// targets keep their floor and their size: 187 px is a 375 px phone zoomed to 200%.
for (const { width, defaultFont, targetAtLeast } of [
  { width: 187, defaultFont: 16, targetAtLeast: 10.6 },
  { width: 240, defaultFont: 24, targetAtLeast: 13 },
]) {
  test(`at ${width} px with a ${defaultFont} px default font, too narrow for large digits, targets stay at least ${targetAtLeast} px, inside their squares, and the grid fits`, async ({
    page,
    today,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addStyleTag({ content: `html { font-size: ${defaultFont}px; }` });
    const { row, column } = twoDigitLines(today.definition);

    expect(await fontSizeOf(rowTarget(page, row.index))).toBeGreaterThanOrEqual(targetAtLeast);
    expect(await fontSizeOf(columnTarget(page, column.index))).toBeGreaterThanOrEqual(targetAtLeast);
    await expectTextInside(rowTarget(page, row.index));
    await expectTextInside(columnTarget(page, column.index));
    const [grid, main] = await Promise.all([
      boxOf(page.getByRole("table", { name: "Grid" })),
      boxOf(page.getByRole("main")),
    ]);
    expect(grid.x + grid.width).toBeLessThanOrEqual(main.x + main.width);
  });
}

// 187 px is a 375 px phone zoomed to 200%, where seven digits can't all be large text.
test("on a page too narrow for large digits, a struck digit is dark enough for normal text", async ({
  page,
  today,
}) => {
  await page.setViewportSize({ width: 187, height: 900 });
  const [struckCell] = cellsOf(today.definition).struck;

  await cell(page, struckCell!).click();

  const struck = cell(page, struckCell!);
  await expect(struck).toHaveAccessibleName(/, struck out$/);
  expect(await fontSizeOf(struck)).toBeLessThan(LARGE_BOLD_TEXT_PX);
  expect(await contrastOf(struck)).toBeGreaterThanOrEqual(4.5);
});

test("once solved, the circles go so the numbers that stay stand plain, and struck digits stay readable", async ({
  page,
  today,
}) => {
  const { struck, kept } = cellsOf(today.definition);
  const [keptByMistake, circledByPlayer, neverCircled] = kept;

  await cell(page, keptByMistake!).click();
  await modeSwitch(page).click();
  await cell(page, circledByPlayer!).click();
  await modeSwitch(page).click();
  await tapCells(page, struck);
  await expect(result(page)).toContainText("Solved!");

  await expect(cell(page, keptByMistake!)).toHaveAccessibleName(/, circled for you$/);
  await expect(cell(page, circledByPlayer!)).toHaveAccessibleName(/, circled$/);
  const plainLook = await circleLookOf(cell(page, neverCircled!));
  expect(await circleLookOf(cell(page, keptByMistake!))).toEqual(plainLook);
  expect(await circleLookOf(cell(page, circledByPlayer!))).toEqual(plainLook);
  await expect(cell(page, struck[0]!)).toHaveAccessibleName(/, struck out$/);
  expect(await contrastOf(cell(page, struck[0]!), { throughTransparent: true })).toBeGreaterThanOrEqual(3);
});

test("with forced colours (Windows High Contrast), struck, circled and open numbers and met and unmet targets still look different", async ({
  page,
  today,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  const [keptByMistake, circledByPlayer, open] = cellsOf(today.definition).kept;
  const firstRowStrikes = strikesInRow(today.definition, 0);

  await tapCells(page, firstRowStrikes);
  await cell(page, keptByMistake!).click();
  await modeSwitch(page).click();
  await cell(page, circledByPlayer!).click();

  await expect(cell(page, firstRowStrikes[0]!)).toHaveCSS("text-decoration-line", "line-through");
  await expect(rowTarget(page, 0)).toHaveAccessibleName(/, complete$/);
  await expect(rowTarget(page, 0)).toHaveCSS("text-decoration-line", "underline");
  await expect(rowTarget(page, 1)).toHaveCSS("text-decoration-line", "none");
  for (const circled of [circledByPlayer!, keptByMistake!]) {
    // oxlint-disable-next-line no-await-in-loop -- one cell after the other
    await expect(cell(page, circled)).toHaveCSS("outline-style", "solid");
  }
  await expect(cell(page, open!)).toHaveCSS("text-decoration-line", "none");
  await expect(cell(page, open!)).not.toHaveCSS("outline-style", "solid");
  await expect(cell(page, circledByPlayer!)).toHaveCSS("text-decoration-line", "none");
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

/** What makes a circled cell look circled: its shape, fill, ring and digit colour. */
function circleLookOf(locator: Locator) {
  return locator.evaluate((element) => {
    const { borderRadius, backgroundColor, boxShadow, color } = getComputedStyle(element);
    return { borderRadius, backgroundColor, boxShadow, color };
  });
}

/** How a target's text looks: its weight, and its colour in sRGB channels (0 to 255). */
function textLookOf(element: Element) {
  const { fontWeight, color } = getComputedStyle(element);
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return { fontWeight, colour: { red: red!, green: green!, blue: blue! } };
}

/** WCAG's large text, for bold: 14 pt. */
const LARGE_BOLD_TEXT_PX = (14 * 96) / 72;

/** Whether a colour is a green: its green channel well above its red and blue. */
function isGreen({ red, green, blue }: { red: number; green: number; blue: number }): boolean {
  return green > red + 40 && green > blue + 20;
}
