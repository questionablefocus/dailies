import { expect, type Page, test as base } from "@playwright/test";

import { countsTowardStreak, outcomeOf } from "../../games/anagram/outcome";
import type { AnagramProgress } from "../../games/anagram/progress";
import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { isPangram } from "../../games/anagram/scoring";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";

export type DailyWordsmith = DailyPuzzle<AnagramPuzzle>;

/** Tests that start on today's Wordsmith page, knowing today's puzzle as the player's browser sees it. */
export const test = base.extend<{ today: DailyWordsmith }>({
  today: async ({ page }, provide) => {
    await openWordsmith(page);
    await provide(await wordsmithPuzzle(page, await todaysDate(page, "anagram")));
  },
});

export const progress = (page: Page) => page.getByRole("region", { name: "Progress" });
export const feedback = (page: Page) => page.getByRole("status", { name: "Word feedback" });
export const currentWord = (page: Page) => page.getByRole("status", { name: "Current word" });
const foundWords = (page: Page) => page.getByRole("region", { name: "Found words" });
const letterTile = (page: Page, letter: string) =>
  page.getByRole("group", { name: "Letters" }).getByRole("button", { name: letter, exact: true });

export async function openWordsmith(page: Page, path = "/anagram") {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

/** The Wordsmith puzzle for a date, from the API. Fails the test if the player can't open it. */
export function wordsmithPuzzle(page: Page, date: string): Promise<DailyWordsmith> {
  return puzzleFor(page, "anagram", date);
}

export async function savedFoundWords(page: Page, date: string): Promise<string[] | undefined> {
  return (await savedProgress<AnagramProgress>(page, "anagram", date))?.foundWords;
}

/** Non-pangram words, shortest first. */
export function shortWords(puzzle: AnagramPuzzle): string[] {
  return puzzle.words.filter((word) => !isPangram(word)).toSorted((a, b) => a.length - b.length);
}

/** Non-pangram words, in order, up to the first set that counts toward the daily streak. */
export function wordsThatCountForTheStreak(puzzle: AnagramPuzzle): string[] {
  const words: string[] = [];
  for (const word of shortWords(puzzle)) {
    words.push(word);
    if (countsTowardStreak(outcomeOf(puzzle, { foundWords: words }))) return words;
  }
  throw new Error("No set of short words reaches the streak milestone");
}

export function shortestWord(puzzle: AnagramPuzzle): string {
  return shortWords(puzzle)[0]!;
}

export async function enterWord(page: Page, word: string) {
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");
}

export async function tapLetters(page: Page, word: string) {
  for (const letter of word) {
    // oxlint-disable-next-line no-await-in-loop -- taps must happen in order
    await letterTile(page, letter).click();
  }
}

export async function expectFoundWords(page: Page, isMobile: boolean, words: string[]) {
  const summary = `You have found ${words.length} ${words.length === 1 ? "word" : "words"}`;
  if (isMobile) await foundWords(page).getByRole("button", { name: summary }).click();
  else await expect(foundWords(page).getByRole("heading", { name: summary })).toBeVisible();
  await expect(foundWords(page).getByRole("listitem")).toHaveText(words.toSorted());
}
