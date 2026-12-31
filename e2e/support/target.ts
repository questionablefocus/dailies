import { expect, type Page } from "@playwright/test";

import type { TargetProgress } from "../../games/target/progress";
import type { PublicTargetPuzzle, TargetPuzzle } from "../../games/target/puzzle";
import { OPERATOR_NAMES, type Step, workThrough } from "../../games/target/steps";
import { solveTarget } from "../../generator/target/solver";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";
import { test as base } from "./test";

export type DailyTarget = DailyPuzzle<TargetPuzzle>;

/**
 * Tests that start on today's Target page, knowing today's puzzle as the player's browser sees it. Players never get
 * the solution, so the test works one out with the puzzle generator's solver.
 */
export const test = base.extend<{ today: DailyTarget }>({
  today: async ({ page }, provide) => {
    await openTarget(page);
    const today = await puzzleFor<PublicTargetPuzzle>(page, "target", await todaysDate(page, "target"));
    await provide({ ...today, definition: withParSolution(today.definition) });
  },
});

export function withParSolution(puzzle: PublicTargetPuzzle): TargetPuzzle {
  const solved = solveTarget(puzzle.numbers, puzzle.target);
  if (solved === undefined) throw new Error(`Today's Target puzzle can't make ${puzzle.target}`);
  return { ...puzzle, solution: solved.solution };
}

export const result = (page: Page) => page.getByRole("region", { name: "Result" });
export const feedback = (page: Page) => page.getByRole("status", { name: "Feedback" });
export const numberTiles = (page: Page) => page.getByRole("list", { name: "Numbers" }).getByRole("button");

export async function openTarget(page: Page, path = "/target") {
  await page.goto(path);
  const firstTile = numberTiles(page).first();
  await expect(firstTile.or(result(page))).toBeVisible();
  if (await firstTile.isVisible()) {
    await expect(firstTile).toBeEnabled();
  }
}

/**
 * Taps the steps' numbers and operators in order, from step `from` when the ones before it are already played. Tiles
 * are found by position, as the rules order the numbers still to use, since two tiles can show the same number.
 */
export async function playSteps(page: Page, puzzle: TargetPuzzle, steps: readonly Step[], { from = 0 } = {}) {
  for (const { step, availableBefore } of workThrough(puzzle, steps).steps.slice(from)) {
    const position = (id: number) => availableBefore.findIndex((number) => number.id === id);
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await numberTiles(page).nth(position(step.left)).click();
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await page.getByRole("button", { name: OPERATOR_NAMES[step.operator], exact: true }).click();
    // oxlint-disable-next-line no-await-in-loop -- taps happen one after another
    await numberTiles(page).nth(position(step.right)).click();
  }
}

export async function savedTargetProgress(page: Page, date: string): Promise<TargetProgress | undefined> {
  return savedProgress<TargetProgress>(page, "target", date);
}

/** Resolves once the page has saved a solve for this puzzle date (the first step's save of a started play comes first). */
export function solveSaved(page: Page, date: string) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().includes(`/${date}/play`) &&
      response.ok() &&
      response.request().postDataJSON().progress.steps.length > 0,
  );
}
