import { expect, type Page } from "@playwright/test";

import { gameBySlug } from "../games/catalog";
import type { WordGuessPuzzle } from "../games/word-guess/puzzle";
import { progressSaved, puzzleFor, shortDate } from "./support/daily-puzzle";
import { expectGuessInRow, guess, openGuesswork } from "./support/guesswork";
import { test } from "./support/test";

/**
 * Guesswork's first puzzle, the oldest one published. Older than the 7-day free window from 4 Jan 2027; until then the
 * Worker tests cover puzzles outside it (test/archive-access.test.ts).
 */
const oldestPuzzleDate = gameBySlug["word-guess"].firstPuzzleDate;

/** A valid guess that isn't the answer of the date's Guesswork puzzle. */
async function aWrongGuessFor(page: Page, date: string): Promise<string> {
  const { definition } = await puzzleFor<WordGuessPuzzle>(page, "word-guess", date);
  return definition.answer === "sound" ? "fight" : "sound";
}

test("a player opens an older puzzle by its link, makes a move and finds it kept after a reload", async ({ page }) => {
  const wrongGuess = await aWrongGuessFor(page, oldestPuzzleDate);
  await openGuesswork(page, `/word-guess/${oldestPuzzleDate}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Guesswork · ${shortDate(oldestPuzzleDate)}`);

  const saved = progressSaved(page, oldestPuzzleDate);
  await guess(page, wrongGuess);
  await saved;

  await page.reload();
  await expectGuessInRow(page, 1, wrongGuess);
});

test("a player opens a game's archive, plays an older puzzle and sees it in progress back in the archive", async ({
  page,
}) => {
  const wrongGuess = await aWrongGuessFor(page, oldestPuzzleDate);
  await page.goto(`/archive/word-guess/${oldestPuzzleDate.slice(0, 7)}`);
  const oldestPuzzle = page.locator(`a[href="/word-guess/${oldestPuzzleDate}"]`);
  await expect(oldestPuzzle).toHaveAccessibleName(/ Play$/);

  await oldestPuzzle.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Guesswork · ${shortDate(oldestPuzzleDate)}`);
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  await guess(page, wrongGuess);
  await expectGuessInRow(page, 1, wrongGuess);
  await page.goBack();

  await expect(oldestPuzzle).toHaveAccessibleName(/ In progress$/);
});

test("from the home page, a player browses the archive, plays an older puzzle and finds it in progress there", async ({
  page,
}) => {
  const wrongGuess = await aWrongGuessFor(page, oldestPuzzleDate);
  await page.goto("/");

  await page.getByRole("link", { name: "Browse the archive" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Archive" })).toBeVisible();
  await page.getByRole("link", { name: /^Guesswork / }).click();
  await expect(page).toHaveURL("/archive/word-guess");
  await page.getByRole("link", { name: monthLinkName(oldestPuzzleDate), exact: true }).click();
  await page.locator(`a[href="/word-guess/${oldestPuzzleDate}"]`).click();

  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  await guess(page, wrongGuess);
  await expectGuessInRow(page, 1, wrongGuess);
  await page.getByRole("link", { name: "More Guesswork puzzles" }).click();

  await expect(page).toHaveURL(`/archive/word-guess/${oldestPuzzleDate.slice(0, 7)}`);
  await expect(page.locator(`a[href="/word-guess/${oldestPuzzleDate}"]`)).toHaveAccessibleName(/ In progress$/);
});

/** A date's month as the archive's month links are named, for example "Dec 2026". */
function monthLinkName(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
