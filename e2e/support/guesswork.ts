import { expect, type Page } from "@playwright/test";

import type { WordGuessProgress } from "../../games/word-guess/game";
import type { WordGuessPuzzle } from "../../games/word-guess/puzzle";
import { puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";

export interface DailyGuesswork {
  date: string;
  number: number;
  answer: string;
  /** Valid guesses that aren't the answer. */
  wrongGuesses: string[];
}

export const row = (page: Page, number: number) => page.getByRole("group", { name: `Guess ${number}`, exact: true });

/** Checks a row shows `word` as a submitted guess: each tile is a letter with its feedback. */
export async function expectGuessInRow(page: Page, number: number, word: string) {
  const tiles = row(page, number).getByRole("img");
  for (const [index, letter] of [...word].entries()) {
    // oxlint-disable-next-line no-await-in-loop -- one tile after another
    await expect(tiles.nth(index)).toHaveAccessibleName(new RegExp(`^${letter.toUpperCase()}, `));
  }
}

export async function openGuesswork(page: Page, path = "/word-guess") {
  await page.goto(path);
  // Waits for the word list too, which loads after the page.
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
}

export async function todaysGuesswork(page: Page): Promise<DailyGuesswork> {
  const date = await todaysDate(page, "word-guess");
  const { number, definition } = await puzzleFor<WordGuessPuzzle>(page, "word-guess", date);
  const wrongGuesses = ["sound", "fight", "query", "civic", "tempo", "boxes", "plank"]
    .filter((word) => word !== definition.answer)
    .slice(0, 6);
  return { date, number, answer: definition.answer, wrongGuesses };
}

export async function savedGuesses(page: Page, date: string): Promise<string[] | undefined> {
  return (await savedProgress<WordGuessProgress>(page, "word-guess", date))?.guesses;
}

export async function guess(page: Page, word: string) {
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");
}

/**
 * Makes the first guess on a page whose word list may still be loading, as after a client-side navigation to the game:
 * Enter then says the list is loading and keeps the guess, so it presses Enter again until the guess is in.
 */
export async function makeFirstGuess(page: Page, word: string) {
  await page.keyboard.type(word);
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(row(page, 1).getByRole("img").first()).toHaveAccessibleName(
      new RegExp(`^${word[0]!.toUpperCase()}, `),
      {
        timeout: 1_000,
      },
    );
  }).toPass();
}
