import { expect, type Locator, type Page } from "@playwright/test";

import { goalWordsOf } from "../../games/anagram/goal-words";
import { countsTowardStreak, outcomeOf } from "../../games/anagram/outcome";
import type { AnagramProgress } from "../../games/anagram/progress";
import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { isPangram } from "../../games/anagram/scoring";
import { type DailyPuzzle, puzzleFor, savedProgress, todaysDate } from "./daily-puzzle";
import { test as base } from "./test";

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
export const currentWord = (page: Page) => page.getByLabel("Current word");
const foundWords = (page: Page) => page.getByRole("region", { name: "Found words" });
const bonusWords = (page: Page) => page.getByRole("region", { name: "Bonus words" });
const letterTile = (page: Page, letter: string) =>
  page.getByRole("group", { name: "Letters" }).getByRole("button", { name: letter, exact: true });

export async function openWordsmith(page: Page, path = "/anagram") {
  await page.goto(path);
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
}

/** The Wordsmith puzzle for a date, from the API. Fails the test if the player can't open it. */
export function wordsmithPuzzle(page: Page, date: string): Promise<DailyWordsmith> {
  return puzzleFor(page, "anagram", date);
}

export async function savedFoundWords(page: Page, date: string): Promise<readonly string[] | undefined> {
  return (await savedProgress<AnagramProgress>(page, "anagram", date))?.foundWords;
}

/** Non-pangram words, shortest first. */
export function shortWords(puzzle: AnagramPuzzle): string[] {
  return puzzle.words.filter((word) => !isPangram(word)).toSorted((a, b) => a.length - b.length);
}

/** The goal words, shortest first: finding them all makes the play done, which counts toward the daily streak. */
export function wordsThatCountForTheStreak(puzzle: AnagramPuzzle): string[] {
  const words = [...goalWordsOf(puzzle)];
  if (!countsTowardStreak(outcomeOf(puzzle, { foundWords: words, bonusWords: [] })))
    throw new Error("The goal words don't count");
  return words;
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

/** Checks the found words list; on a small screen (`smallScreen`) it starts collapsed, so this opens it first. */
export async function expectFoundWords(page: Page, smallScreen: boolean, words: string[]) {
  const summary = `You have found ${words.length} ${words.length === 1 ? "word" : "words"}`;
  await expectWordList(foundWords(page), smallScreen, summary, words);
}

/** Checks the bonus words list, which, like the found words, starts collapsed on a small screen. */
export async function expectBonusWords(page: Page, smallScreen: boolean, words: string[]) {
  const summary = `${words.length} ${words.length === 1 ? "bonus word" : "bonus words"}, which don't score`;
  await expectWordList(bonusWords(page), smallScreen, summary, words);
}

async function expectWordList(list: Locator, smallScreen: boolean, summary: string, words: string[]) {
  if (smallScreen) await list.getByRole("button", { name: summary }).click();
  else await expect(list.getByRole("heading", { name: summary })).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveText(words.toSorted());
}
