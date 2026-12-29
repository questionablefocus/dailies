import { expect } from "@playwright/test";

import { progressSaved } from "./support/daily-puzzle";
import { feedback, playSteps, result, savedTargetProgress, steppedThrough, test } from "./support/target";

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
  const value = steppedThrough(puzzle, firstStep)[0]!.made.value;

  await playSteps(page, puzzle, firstStep);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("list", { name: "This try" })).toHaveCount(0);

  await playSteps(page, puzzle, firstStep);
  const saved = progressSaved(page, today.date);
  await page.getByRole("button", { name: "Bank closest" }).click();
  await expect(feedback(page)).toContainText(`Banked ${value}: ${Math.abs(value - puzzle.target)} away`);
  await saved;
  await expect(page.getByText(`Closest so far ${value}`)).toBeVisible();

  await playSteps(page, puzzle, firstStep);
  await page.getByRole("button", { name: "Bank closest" }).click();
  await expect(feedback(page)).toContainText("no closer than your closest try");
  expect(await savedTargetProgress(page, today.date)).toEqual({ tries: [firstStep], revealed: false });
});

test("revealing a solution finishes the puzzle unsolved and shows a par solution", async ({ page, today }) => {
  const saved = progressSaved(page, today.date);

  await page.getByRole("button", { name: "Reveal a solution" }).click();
  await page.getByRole("button", { name: "Reveal", exact: true }).click();
  await saved;

  await expect(result(page)).toContainText("Revealed");
  await expect(page.getByRole("list", { name: "A solution" }).getByRole("listitem")).toHaveCount(
    today.definition.solution.length,
  );
  expect(await savedTargetProgress(page, today.date)).toEqual({ tries: [], revealed: true });
});

test("a try banked while offline is saved once the browser is back online", async ({ page, context, today }) => {
  const { definition: puzzle } = today;
  const firstStep = puzzle.solution.slice(0, 1);
  await context.setOffline(true);

  await playSteps(page, puzzle, firstStep);
  await page.getByRole("button", { name: "Bank closest" }).click();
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
