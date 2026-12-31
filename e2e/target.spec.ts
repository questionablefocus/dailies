import { expect } from "@playwright/test";

import { OPERATOR_NAMES, OPERATORS, type Step, workThrough } from "../games/target/steps";
import { flushProgressSave, hidePage } from "./support/daily-puzzle";
import {
  feedback,
  numberTiles,
  openTarget,
  playSteps,
  result,
  savedTargetProgress,
  solveSaved,
  test,
} from "./support/target";
import { TARGET_FIXTURE } from "./support/target-fixture";
import { test as base } from "./support/test";

test("making the target with the fewest numbers solves the puzzle on par, and stays solved after a reload", async ({
  page,
  today,
}) => {
  const { definition: puzzle } = today;
  const saved = solveSaved(page, today.date);

  await playSteps(page, puzzle, puzzle.solution);
  await saved;

  await expect(result(page)).toContainText("Solved, on par!");
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await page.reload();
  await expect(result(page)).toContainText(`With ${puzzle.par} numbers.`);
  expect(await savedTargetProgress(page, today.date)).toEqual({ started: true, steps: puzzle.solution });
});

test("the first step saves the play as started, and further non-solving steps don't save again", async ({
  page,
  today,
}) => {
  const { definition: puzzle } = today;
  const firstStep = puzzle.solution.slice(0, 1);
  const savedProgresses: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT") savedProgresses.push(request.postDataJSON().progress);
  });

  await playSteps(page, puzzle, firstStep);
  await flushProgressSave(page, today.date);

  await page.getByRole("button", { name: "Undo" }).click();
  await playSteps(page, puzzle, firstStep);
  await hidePage(page);
  await page.reload();

  expect(savedProgresses, "only the first step saves").toEqual([{ started: true, steps: [] }]);
  expect(await savedTargetProgress(page, today.date)).toEqual({ started: true, steps: [] });
});

test("undo and reset clear steps from the current try", async ({ page, today }) => {
  const { definition: puzzle } = today;
  const firstStep = puzzle.solution.slice(0, 1);
  const value = workThrough(puzzle, firstStep).steps[0]!.made.value;
  const thisTry = page.getByRole("list", { name: "This try" });
  const announcement = page.getByRole("status", { name: "Latest step" });

  await playSteps(page, puzzle, firstStep);
  await expect(announcement).toHaveText(new RegExp(`= ${value}$`));

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(thisTry).toHaveCount(0);
  await expect(announcement, "Undo announces nothing as new").toHaveText("");

  await playSteps(page, puzzle, firstStep);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(thisTry).toHaveCount(0);
});

test("invalid operations explain why they aren't allowed and leave the numbers untouched", async ({ page, today }) => {
  // TARGET_FIXTURE has [50, 9, 9, 8, 8, 4]: 9 ÷ 4 has a remainder, and 4 − 9 is below zero.
  expect(today.definition.numbers).toEqual(TARGET_FIXTURE.numbers);
  const tiles = numberTiles(page);

  await tiles.nth(1).click(); // 9
  await page.getByRole("button", { name: OPERATOR_NAMES["/"], exact: true }).click();
  await tiles.nth(5).click(); // 4
  await expect(feedback(page)).toHaveText("That doesn't divide exactly");
  await expect(tiles).toHaveCount(6);

  await tiles.nth(5).click(); // 4
  await page.getByRole("button", { name: OPERATOR_NAMES["-"], exact: true }).click();
  await tiles.nth(1).click(); // 9
  await expect(feedback(page)).toHaveText("That would make zero or less: put the larger number first");
  await expect(tiles).toHaveCount(6);
});

test("a solve made while offline is saved once the browser is back online", async ({ page, context, today }) => {
  const { definition: puzzle } = today;
  await context.setOffline(true);

  await playSteps(page, puzzle, puzzle.solution);
  await expect(result(page)).toContainText("Solved");

  const saved = solveSaved(page, today.date);
  await context.setOffline(false);
  await saved;
  expect(await savedTargetProgress(page, today.date)).toEqual({ started: true, steps: puzzle.solution });
});

base("on a keyboard, the + - * / keys pick each operator once a number is picked", async ({ page, isMobile }) => {
  base.skip(isMobile, "Phones have no physical keyboard");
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
  const announcement = page.getByRole("status", { name: "Latest step" });

  await playSteps(page, today.definition, steps.slice(0, 1));
  await expect(announcement).toHaveText("9 + 8 = 17");
  // Observe live-region child mutations generically (without coupling to a specific child tag).
  await announcement.evaluate((region) => {
    const state = { mutations: 0 };
    (window as unknown as { liveMutations: typeof state }).liveMutations = state;
    new MutationObserver(() => {
      state.mutations += 1;
    }).observe(region, { childList: true, subtree: true, characterData: true });
  });
  await playSteps(page, today.definition, steps, { from: 1 });

  await expect(page.getByRole("list", { name: "This try" }).getByRole("listitem")).toHaveText([
    "9 + 8 = 17",
    "9 + 8 = 17",
  ]);
  await expect(announcement).toHaveText("9 + 8 = 17");
  const mutations = await page.evaluate(
    () => (window as unknown as { liveMutations?: { mutations: number } }).liveMutations?.mutations ?? 0,
  );
  expect(mutations, "the live region mutated so screen readers announce the repeated step").toBeGreaterThan(0);
});
