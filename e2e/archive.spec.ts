import { expect } from "@playwright/test";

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

test("a player opens an older puzzle by its link, makes a move and finds it kept after a reload", async ({ page }) => {
  const { definition } = await puzzleFor<WordGuessPuzzle>(page, "word-guess", oldestPuzzleDate);
  const wrongGuess = definition.answer === "sound" ? "fight" : "sound";
  await openGuesswork(page, `/word-guess/${oldestPuzzleDate}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Guesswork · ${shortDate(oldestPuzzleDate)}`);

  const saved = progressSaved(page, oldestPuzzleDate);
  await guess(page, wrongGuess);
  await saved;

  await page.reload();
  await expectGuessInRow(page, 1, wrongGuess);
});
