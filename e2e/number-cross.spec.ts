import { expect } from "@playwright/test";

import { MAX_MOVES } from "../games/number-cross/progress";
import { equationsThrough, numberAt, type NumberCrossPuzzle } from "../games/number-cross/puzzle";
import { toCalendarDate } from "../server/shared/calendar-date";
import { boxOf, progressSaved, puzzleFor, UNTIL_SAVED } from "./support/daily-puzzle";
import {
  bank,
  bankNumber,
  choose,
  feedback,
  grid,
  lives,
  mistakes,
  place,
  result,
  savedMoves,
  solvingMoves,
  square,
  test,
} from "./support/number-cross";
import { layoutFixtureDates } from "./support/number-cross-fixture";

test("placing every missing number solves the puzzle, and it stays solved after a reload", async ({ page, today }) => {
  const moves = solvingMoves(today.definition);

  for (const { cell, number } of moves) {
    // oxlint-disable-next-line no-await-in-loop -- numbers are placed one after another
    await place(page, today.definition, cell, number);
  }

  await expect(result(page)).toContainText("Solved without a mistake!");
  await expect(result(page).getByRole("heading", { name: "Solved without a mistake!" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await expect.poll(async () => (await savedMoves(page, today.date))?.length, UNTIL_SAVED).toBe(moves.length);
  await page.reload();
  await expect(result(page)).toContainText("Solved without a mistake!");
});

test("a number can be picked first, then its square", async ({ page, today }) => {
  const [first] = solvingMoves(today.definition);
  await choose(page, today.definition, numberCellNotBlank(today.definition));

  await bankNumber(page, first!.number).click();
  await expect(bankNumber(page, first!.number)).toHaveAttribute("aria-pressed", "true");
  await square(page, first!.cell).click();

  await expect(square(page, first!.cell)).toHaveAccessibleName(
    new RegExp(`^Row \\d+, column \\d+, ${first!.number}, placed,`),
  );
});

test("a square's name reads out the equations it's in, with ? for numbers not placed yet", async ({ page, today }) => {
  const [cell] = today.definition.blanks;
  const equations = equationsThrough(today.definition, cell!);

  await expect(square(page, cell!)).toHaveAccessibleName(
    new RegExp(`^Row ${cell![0] + 1}, column ${cell![1] + 1}, empty, in .*\\?.*`),
  );
  expect(equations.length).toBeGreaterThan(0);
});

test("a wrong number costs a life, isn't placed, and is ruled out for that square at no further cost", async ({
  page,
  today,
}) => {
  const [mistake] = mistakes(today.definition, 1);

  await place(page, today.definition, mistake!.cell, mistake!.number);

  await expect(feedback(page)).toHaveText(`${mistake!.number} doesn't go there. 2 lives left.`);
  await expect(square(page, mistake!.cell)).toHaveAccessibleName(/, empty, /);
  await expect(lives(page, 2)).toBeAttached();
  await expect(
    bank(page)
      .getByRole("button", { name: `${mistake!.number}, ruled out here` })
      .first(),
  ).toBeVisible();

  await bankNumber(page, mistake!.number).click();
  await expect(feedback(page)).toHaveText(`${mistake!.number} is ruled out here.`);
  await expect(lives(page, 2)).toBeAttached();
});

test("after three mistakes the board locks until the player restarts with three lives", async ({ page, today }) => {
  const three = mistakes(today.definition, 3);
  for (const { cell, number } of three) {
    // oxlint-disable-next-line no-await-in-loop -- one mistake after another
    await place(page, today.definition, cell, number);
  }

  await expect(feedback(page)).toHaveText(`${three[2]!.number} doesn't go there. Out of lives. Restart to try again.`);
  await expect(lives(page, 0)).toBeAttached();
  await expect(square(page, three[0]!.cell)).toBeDisabled();
  await expect(bank(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Restart" })).toBeFocused();

  await page.getByRole("button", { name: "Restart" }).click();

  await expect(lives(page, 3)).toBeAttached();
  await expect(feedback(page)).toHaveText("Grid cleared. You have 3 lives again.");
  await expect(bank(page).getByRole("button", { name: /ruled out/ })).toHaveCount(0);
  await expect
    .poll(async () => (await savedMoves(page, today.date))?.at(-1), UNTIL_SAVED)
    .toEqual({ action: "restart" });
});

test("a solve after a mistake shows the lives it was solved with", async ({ page, today }) => {
  const [mistake] = mistakes(today.definition, 1);
  await place(page, today.definition, mistake!.cell, mistake!.number);

  for (const { cell, number } of solvingMoves(today.definition)) {
    // oxlint-disable-next-line no-await-in-loop -- numbers are placed one after another
    await place(page, today.definition, cell, number);
  }

  await expect(result(page)).toContainText("Solved!");
  await expect(result(page)).not.toContainText("without a mistake");
  await expect(result(page).getByText("2 of 3 lives left")).toBeAttached();
});

for (const size of ["small", "large"] as const) {
  for (const width of [320, 360]) {
    test(`a ${size} grid and its bank fit a ${width} px wide phone, centred, and a message doesn't move them`, async ({
      page,
    }) => {
      const date = layoutFixtureDates(toCalendarDate(new Date()))[size];
      await page.setViewportSize({ width, height: 740 });
      await page.goto(`/number-cross/${date}`);
      await page.waitForLoadState("networkidle");
      const { definition } = await puzzleFor<NumberCrossPuzzle>(page, "number-cross", date);
      expect(definition.size).toBe(size);
      const gridBefore = await boxOf(grid(page));
      const bankBox = await boxOf(bank(page));

      expect(Math.abs(gridBefore.x - (width - gridBefore.x - gridBefore.width))).toBeLessThanOrEqual(2);
      expect(gridBefore.x).toBeGreaterThanOrEqual(0);
      expect(bankBox.x).toBeGreaterThanOrEqual(0);
      expect(bankBox.x + bankBox.width).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      const [mistake] = mistakes(definition, 1);
      await place(page, definition, mistake!.cell, mistake!.number);
      await expect(feedback(page)).toContainText("doesn't go there");
      expect((await boxOf(grid(page))).y).toBe(gridBefore.y);
    });
  }
}

test("digits typed in a square go once focus leaves the grid, so Enter on a bank number places only that number", async ({
  page,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const [first] = solvingMoves(today.definition);
  await choose(page, today.definition, first!.cell);
  await square(page, first!.cell).focus();
  await page.keyboard.type(String(first!.number).slice(0, 1));
  await expect(square(page, first!.cell)).toHaveAccessibleName(/, \d+ typed, /);

  await bankNumber(page, first!.number).focus();

  await expect(square(page, first!.cell)).toHaveAccessibleName(/, empty, in /);
  await page.keyboard.press("Enter");
  await expect(square(page, first!.cell)).toHaveAccessibleName(new RegExp(`, ${first!.number}, placed, `));
  await expect(lives(page, 3)).toBeAttached();
});

test("numbers are only crossed out for an empty square they were wrong in", async ({ page, today }) => {
  const [mistake] = mistakes(today.definition, 1);
  await place(page, today.definition, mistake!.cell, mistake!.number);
  await expect(
    bank(page)
      .getByRole("button", { name: /ruled out here/ })
      .first(),
  ).toBeVisible();

  await choose(page, today.definition, numberCellNotBlank(today.definition));

  await expect(bank(page).getByRole("button", { name: /ruled out here/ })).toHaveCount(0);
});

test("on a keyboard, arrow keys move between number squares and a typed number goes in on Enter", async ({
  page,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const [first] = solvingMoves(today.definition);
  await choose(page, today.definition, first!.cell);
  await square(page, first!.cell).focus();

  await page.keyboard.type(String(first!.number));
  await expect(square(page, first!.cell)).toHaveAccessibleName(/, empty, \d+ typed, /);
  await page.keyboard.press("Enter");

  await expect(square(page, first!.cell)).toHaveAccessibleName(new RegExp(`, ${first!.number}, placed, `));
  const [row, column] = first!.cell;
  const direction = column + 2 < today.definition.grid.length ? "ArrowRight" : "ArrowLeft";
  await page.keyboard.press(direction);
  await expect(
    grid(page)
      .getByRole("button", { name: new RegExp(`^Row ${row + 1}, column `) })
      .and(page.locator(":focus")),
  ).toBeVisible();
  await expect(square(page, first!.cell)).not.toBeFocused();
});

test("moves made offline are saved once the browser is back online", async ({ page, context, today }) => {
  const [first] = solvingMoves(today.definition);
  await context.setOffline(true);

  await place(page, today.definition, first!.cell, first!.number);
  await expect(square(page, first!.cell)).toHaveAccessibleName(new RegExp(`, ${first!.number}, placed, `));

  const saved = progressSaved(page, today.date);
  await context.setOffline(false);
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([first]);
});

test("a play that has made every move a log can hold says it can't be finished", async ({ page, today }) => {
  const attempt = [...mistakes(today.definition, 3), { action: "restart" as const }];
  const moves = Array.from({ length: MAX_MOVES / attempt.length }, () => attempt).flat();
  const saved = await page.request.put(`/api/v1/games/number-cross/puzzles/${today.date}/play`, {
    data: { progress: { moves }, localDate: today.date },
  });
  expect(saved.ok()).toBe(true);

  await page.reload();

  await expect(page.getByText("This puzzle has reached the move limit and can't be finished today")).toBeVisible();
  await expect(square(page, today.definition.blanks[0]!)).toBeDisabled();
  await expect(bank(page)).toBeHidden();
});

test("How to play explains the sums, placing numbers and lives", async ({ page, today: _today }) => {
  const dialog = page.getByRole("dialog", { name: "How to play Number Cross" });

  // Press again if the page wasn't hydrated yet.
  await expect(async () => {
    await page.getByRole("button", { name: "How to play" }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(dialog).toContainText("any of them can be missing, results too");
  await expect(dialog).toContainText("type the number and press Enter");
  await expect(dialog).toContainText("It's crossed out for that square");
});

/** A number square that isn't a blank, so choosing it leaves a picked number waiting for a square. */
function numberCellNotBlank(puzzle: Parameters<typeof numberAt>[0]) {
  for (const [row, squares] of puzzle.grid.entries()) {
    for (const [column, value] of squares.entries()) {
      const isBlank = puzzle.blanks.some((blank) => blank[0] === row && blank[1] === column);
      if (typeof value === "number" && !isBlank) return [row, column] as const;
    }
  }
  throw new Error("Every number square is a blank");
}
