import { expect, type Page, type Response } from "@playwright/test";

import type { WordGuessProgress } from "../../games/word-guess/game";
import type { WordGuessPuzzle } from "../../games/word-guess/puzzle";
import { puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";
import { test as base } from "./test";

export interface DailyGuesswork {
  date: string;
  number: number;
  answer: string;
  /** Valid guesses that aren't the answer. */
  wrongGuesses: string[];
}

/** Tests that request `today` start on today's Guesswork page, knowing today's puzzle as the browser sees it. */
export const test = base.extend<{ today: DailyGuesswork }>({
  today: async ({ page }, provide) => {
    await openGuesswork(page);
    await provide(await todaysGuesswork(page));
  },
});

export const row = (page: Page, number: number) => page.getByRole("group", { name: `Guess ${number}`, exact: true });

/** Checks a row shows `word` as a submitted guess: each tile is a letter with its feedback. */
export async function expectGuessInRow(page: Page, number: number, word: string) {
  const tiles = row(page, number).getByRole("img");
  for (const [index, letter] of [...word].entries()) {
    // oxlint-disable-next-line no-await-in-loop -- one tile after another
    await expect(tiles.nth(index)).toHaveAccessibleName(new RegExp(`^${letter.toUpperCase()}, `));
  }
}

/** Waits until the Guesswork board is hydrated and the valid-guess word list chunk has loaded (even from cache). */
export async function waitUntilGuessworkReady(page: Page) {
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  await page.waitForFunction(
    () => performance.getEntriesByType("resource").some((entry) => entry.name.includes("word-guess-guesses")),
    undefined,
    { polling: 50 },
  );
}

/**
 * The valid-guess word list chunk, loaded fresh or, when the browser already has it (a second visit in the same
 * test), revalidated from its cache with 304 Not Modified.
 */
function isLoadedWordListChunk(response: Response) {
  return response.url().includes("word-guess-guesses") && (response.ok() || response.status() === 304);
}

/**
 * Opens Guesswork and waits until the board is hydrated and the valid-guess word list chunk has loaded (so a test
 * going offline immediately afterwards won't race the chunk load). Uses `waitForResponse` rather than `performance`
 * so it also works when `page.clock.install()` is active.
 */
export async function openGuesswork(page: Page, path = "/word-guess") {
  const guessListReady = page.waitForResponse(isLoadedWordListChunk);
  await page.goto(path);
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  await (await guessListReady).finished();
}

/** Reloads Guesswork and waits for hydration and the word list chunk before returning. */
export async function reloadGuesswork(page: Page) {
  await page.reload();
  await waitUntilGuessworkReady(page);
}

export async function todaysGuesswork(page: Page): Promise<DailyGuesswork> {
  const date = await todaysDate(page, "word-guess");
  const { number, definition } = await puzzleFor<WordGuessPuzzle>(page, "word-guess", date);
  const wrongGuesses = ["sound", "fight", "query", "civic", "tempo", "boxes", "plank"]
    .filter((word) => word !== definition.answer)
    .slice(0, 6);
  return { date, number, answer: definition.answer, wrongGuesses };
}

export async function savedGuesses(page: Page, date: string): Promise<readonly string[] | undefined> {
  return (await savedProgress<WordGuessProgress>(page, "word-guess", date))?.guesses;
}

export async function guess(page: Page, word: string) {
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");
}

/** How many times `guessOnceTheWordListLoads` presses Enter while the word list is still loading. */
const ENTERS_WHILE_THE_WORD_LIST_LOADS = 10;

/**
 * Makes a guess once the page can check it, as after a client-side navigation to the game, when the word list may still
 * be loading: Enter then says so and keeps the guess, so it presses Enter again once that message has gone. Any other
 * answer to Enter fails at once. Checks the guess is in row 1, so it's for a first guess.
 */
export async function guessOnceTheWordListLoads(page: Page, word: string) {
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  await page.keyboard.type(word);
  const submitted = row(page, 1)
    .getByRole("img", { name: new RegExp(`^${word[0]!.toUpperCase()}, `) })
    .first();
  const stillLoading = page.getByRole("status").getByText("Loading the word list");
  for (let enters = 0; enters < ENTERS_WHILE_THE_WORD_LIST_LOADS; enters += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one Enter after another
    await page.keyboard.press("Enter");
    // oxlint-disable-next-line no-await-in-loop
    await expect(submitted.or(stillLoading).first()).toBeVisible();
    // oxlint-disable-next-line no-await-in-loop
    if (await submitted.isVisible()) return;
    // oxlint-disable-next-line no-await-in-loop
    await expect(stillLoading).toBeHidden();
  }
  throw new Error(`The word list was still loading after ${ENTERS_WHILE_THE_WORD_LIST_LOADS} presses of Enter`);
}
