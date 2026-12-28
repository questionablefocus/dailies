import { expect, type Page, test as base } from "@playwright/test";

import type { AnagramPuzzle } from "../../games/anagram/puzzle";
import { isPangram } from "../../games/anagram/scoring";

export interface DailyWordsmith {
  date: string;
  number: number;
  definition: AnagramPuzzle;
}

/** Tests that start on today's Wordsmith page, knowing today's puzzle as the player's browser sees it. */
export const test = base.extend<{ today: DailyWordsmith }>({
  today: async ({ page }, provide) => {
    await openWordsmith(page);
    await provide(await wordsmithPuzzle(page, await todaysDate(page)));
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

async function todaysDate(page: Page): Promise<string> {
  const { games } = await (await page.request.get("/api/v1/games")).json();
  return games.find((game: { slug: string }) => game.slug === "anagram").today.date;
}

/** The puzzle for a date and the player's saved progress on it, from the API; undefined if it can't be opened. */
export async function wordsmithPuzzle(page: Page, date: string): Promise<DailyWordsmith> {
  const response = await page.request.get(`/api/v1/games/anagram/puzzles/${date}`);
  expect(response.ok(), `the Wordsmith puzzle for ${date} can be opened`).toBe(true);
  const { puzzle } = await response.json();
  return { date, number: puzzle.number, definition: puzzle.definition };
}

export async function savedFoundWords(page: Page, date: string): Promise<string[] | undefined> {
  const { play } = await (await page.request.get(`/api/v1/games/anagram/puzzles/${date}`)).json();
  return play?.progress.foundWords;
}

/** Non-pangram words, shortest first. */
export function shortWords(puzzle: AnagramPuzzle): string[] {
  return puzzle.words.filter((word) => !isPangram(word)).toSorted((a, b) => a.length - b.length);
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

/** Resolves once the page has saved progress for this puzzle date. */
export function progressSaved(page: Page, date: string) {
  return page.waitForResponse(
    (response) => response.request().method() === "PUT" && response.url().includes(`/${date}/play`) && response.ok(),
  );
}

export function shortDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
