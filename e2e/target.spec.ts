import { expect } from "@playwright/test";

import { OPERATOR_NAMES, OPERATORS, type Step, workThrough } from "../games/target/steps";
import { progressSaved } from "./support/daily-puzzle";
import { feedback, numberTiles, openTarget, playSteps, result, savedTargetProgress, test } from "./support/target";
import { TARGET_FIXTURE } from "./support/target-fixture";

test("making the target with the fewest numbers solves the puzzle on par, and stays solved after a reload", async ({
  page,
  today,
}) => {
  const { definition: puzzle } = today;
  const saved = progressSaved(page, today.date);

  await playSteps(page, puzzle, puzzle.solution);
  await saved;

  await expect(result(page)).toContainText("Solved, on par!");
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await page.reload();
  await expect(result(page)).toContainText(`In 1 try with ${puzzle.par} numbers.`);
  expect(await savedTargetProgress(page, today.date)).toEqual({ tries: [puzzle.solution], revealed: false });
});

test("a try that misses can be undone, or banked as the closest so far, but only if it's closer", async ({
  page,
  today,
}) => {
  const { definition: puzzle } = today;
  const firstStep = puzzle.solution.slice(0, 1);
  const value = workThrough(puzzle, firstStep).steps[0]!.made.value;

  const announcement = page.getByRole("status", { name: "Latest step" });
  await playSteps(page, puzzle, firstStep);
  await expect(announcement).toHaveText(new RegExp(`= ${value}$`));
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("list", { name: "This try" })).toHaveCount(0);
  await expect(announcement, "Undo announces nothing as new").toHaveText("");

  await playSteps(page, puzzle, firstStep);
  const saved = progressSaved(page, today.date);
  await page.getByRole("button", { name: "Bank result" }).click();
  await expect(feedback(page)).toContainText(`Banked ${value}: ${Math.abs(value - puzzle.target)} away`);
  await saved;
  await expect(page.getByText(`Closest so far ${value}`)).toBeVisible();

  await playSteps(page, puzzle, firstStep);
  await page.getByRole("button", { name: "Bank result" }).click();
  await expect(feedback(page)).toContainText("no closer than your closest try");
  expect(await savedTargetProgress(page, today.date)).toEqual({ tries: [firstStep], revealed: false });
});

test("there's no way to give up and see a solution, before or after banking a try", async ({ page, today }) => {
  const { definition: puzzle } = today;
  const reveal = page.getByRole("button", { name: /reveal/i });
  await expect(page.getByRole("button", { name: "Bank result" })).toBeVisible();
  await expect(reveal).toHaveCount(0);

  await playSteps(page, puzzle, puzzle.solution.slice(0, 1));
  await page.getByRole("button", { name: "Bank result" }).click();
  await expect(feedback(page)).toContainText("Banked");
  await expect(reveal).toHaveCount(0);

  await page.getByRole("button", { name: "How to play" }).click();
  await expect(page.getByRole("dialog", { name: "How to play Target" })).not.toContainText(/reveal/i);
});

test("a try banked while offline is saved once the browser is back online", async ({ page, context, today }) => {
  const { definition: puzzle } = today;
  const firstStep = puzzle.solution.slice(0, 1);
  await context.setOffline(true);

  await playSteps(page, puzzle, firstStep);
  await page.getByRole("button", { name: "Bank result" }).click();
  await expect(feedback(page)).toContainText("Banked");

  const saved = progressSaved(page, today.date);
  await context.setOffline(false);
  await saved;
  expect(await savedTargetProgress(page, today.date)).toEqual({ tries: [firstStep], revealed: false });
});

test("on a keyboard, Backspace undoes a step and Enter banks the try", async ({ page, today, isMobile }) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const { definition: puzzle } = today;
  const firstStep = puzzle.solution.slice(0, 1);

  await playSteps(page, puzzle, firstStep);
  await page.keyboard.press("Backspace");
  await expect(page.getByRole("list", { name: "This try" })).toHaveCount(0);

  await playSteps(page, puzzle, firstStep);
  await page.keyboard.press("Enter");
  await expect(feedback(page)).toContainText("Banked");
});

test("on a keyboard, the + - * / keys pick each operator once a number is picked", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  await openTarget(page);
  await numberTiles(page).first().click();

  for (const operator of OPERATORS) {
    // oxlint-disable-next-line no-await-in-loop -- one key at a time
    await page.keyboard.type(operator);
    // oxlint-disable-next-line no-await-in-loop -- one key at a time
    await expect(page.getByRole("button", { name: OPERATOR_NAMES[operator], exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
});

test("a keyboard player's focus moves to the new number when the two tiles they combined disappear", async ({
  page,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const { definition: puzzle } = today;
  const { step, availableBefore, made } = workThrough(puzzle, puzzle.solution.slice(0, 1)).steps[0]!;
  const tileFor = (id: number) => numberTiles(page).nth(availableBefore.findIndex((number) => number.id === id));

  await tileFor(step.left).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type(step.operator);
  await tileFor(step.right).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("list", { name: "This try" })).toContainText(`= ${made.value}`);
  await expect(numberTiles(page).last()).toHaveText(String(made.value));
  await expect(numberTiles(page).last()).toBeFocused();
});

test("on a keyboard, Backspace cancels a pick before it undoes a step", async ({ page, today, isMobile }) => {
  test.skip(isMobile, "Phones have no physical keyboard");
  const { definition: puzzle } = today;
  const firstStep = puzzle.solution.slice(0, 1);

  await playSteps(page, puzzle, firstStep);
  await numberTiles(page).first().click();
  await expect(numberTiles(page).first()).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Backspace");
  await expect(numberTiles(page).first()).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("list", { name: "This try" })).toHaveCount(1);

  await page.keyboard.press("Backspace");
  await expect(page.getByRole("list", { name: "This try" })).toHaveCount(0);
});

test("a step is read out to screen readers even when it reads the same as the one before", async ({ page, today }) => {
  // Today's puzzle is the e2e fixture, with 9, 9, 8 and 8: "9 + 8 = 17" can be made twice in a row.
  expect(today.definition).toMatchObject({ numbers: TARGET_FIXTURE.numbers, target: TARGET_FIXTURE.target });
  const steps: Step[] = [
    { left: 1, operator: "+", right: 3 },
    { left: 2, operator: "+", right: 4 },
  ];
  const announcement = page.getByRole("status", { name: "Latest step" }).locator("p");

  await playSteps(page, today.definition, steps.slice(0, 1));
  await expect(announcement).toHaveText("9 + 8 = 17");
  const firstLine = await announcement.elementHandle();
  await playSteps(page, today.definition, steps, { from: 1 });

  await expect(page.getByRole("list", { name: "This try" }).getByRole("listitem")).toHaveText([
    "9 + 8 = 17",
    "9 + 8 = 17",
  ]);
  await expect(announcement).toHaveText("9 + 8 = 17");
  expect(await firstLine?.evaluate((line) => line.isConnected), "the line is read out again as a new one").toBe(false);
});
