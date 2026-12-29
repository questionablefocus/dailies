import { expect, type Page, test as base } from "@playwright/test";

import { gameBySlug } from "../../games/catalog";
import type { TargetProgress } from "../../games/target/progress";
import type { TargetPuzzle } from "../../games/target/puzzle";
import { applyStep, type Step, startTry } from "../../games/target/steps";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";

export type DailyTarget = DailyPuzzle<TargetPuzzle>;

const OPERATOR_NAMES = { "+": "plus", "-": "minus", "*": "times", "/": "divided by" } as const;

/** Tests that start on today's Target page, knowing today's puzzle as the player's browser sees it. */
export const test = base.extend<{ today: DailyTarget }>({
  today: async ({ page }, provide) => {
    const date = await todaysDate(page, "target");
    base.skip(date < gameBySlug.target.firstPuzzleDate, "Target's first puzzle isn't out yet");
    await openTarget(page);
    await provide(await puzzleFor(page, "target", date));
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
  let tryInPlay = startTry(puzzle);
  for (const step of steps) {
    const position = (id: number) => tryInPlay.available.findIndex((number) => number.id === id);
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await numberTiles(page).nth(position(step.left)).click();
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await page.getByRole("button", { name: OPERATOR_NAMES[step.operator], exact: true }).click();
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await numberTiles(page).nth(position(step.right)).click();
    const played = applyStep(tryInPlay, step);
    expect(played.accepted, "the test's steps follow the rules").toBe(true);
    if (played.accepted) tryInPlay = played.tryInPlay;
  }
}

export async function savedTargetProgress(page: Page, date: string): Promise<TargetProgress | undefined> {
  return savedProgress<TargetProgress>(page, "target", date);
}
