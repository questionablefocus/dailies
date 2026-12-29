import { type Page, test as base } from "@playwright/test";

import type { TargetProgress } from "../../games/target/progress";
import type { TargetPuzzle } from "../../games/target/puzzle";
import { OPERATOR_NAMES, type Step, stepThrough } from "../../games/target/steps";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";

export type DailyTarget = DailyPuzzle<TargetPuzzle>;

/** Tests that start on today's Target page, knowing today's puzzle as the player's browser sees it. */
export const test = base.extend<{ today: DailyTarget }>({
  today: async ({ page }, provide) => {
    await openTarget(page);
    await provide(await puzzleFor(page, "target", await todaysDate(page, "target")));
  },
});

export const feedback = (page: Page) => page.getByRole("status", { name: "Feedback" });
export const result = (page: Page) => page.getByRole("region", { name: "Result" });
const numberTiles = (page: Page) => page.getByRole("list", { name: "Numbers" }).getByRole("button");

export async function openTarget(page: Page) {
  await page.goto("/target");
  await page.waitForLoadState("networkidle");
}

/**
 * Taps the steps' numbers and operators in order. Tiles are found by position, as the rules order the numbers still
 * to use, since two tiles can show the same number.
 */
export async function playSteps(page: Page, puzzle: TargetPuzzle, steps: readonly Step[]) {
  for (const { step, availableBefore } of steppedThrough(puzzle, steps)) {
    const position = (id: number) => availableBefore.findIndex((number) => number.id === id);
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await numberTiles(page).nth(position(step.left)).click();
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await page.getByRole("button", { name: OPERATOR_NAMES[step.operator], exact: true }).click();
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await numberTiles(page).nth(position(step.right)).click();
  }
}

/** What each of a try's steps made, failing the test if the test's own steps break the rules. */
export function steppedThrough(puzzle: TargetPuzzle, steps: readonly Step[]) {
  const stepped = stepThrough(puzzle, steps);
  if (!stepped.accepted) throw new Error(`The test's steps break the rules (${stepped.reason})`);
  return stepped.record.steps;
}

export async function savedTargetProgress(page: Page, date: string): Promise<TargetProgress | undefined> {
  return savedProgress<TargetProgress>(page, "target", date);
}
