import { expect, type Page, test as base } from "@playwright/test";

import { milestoneThresholds } from "../games/anagram/milestones";
import type { AnagramPuzzle } from "../games/anagram/puzzle";
import { isPangram, scoreWord } from "../games/anagram/scoring";
import { archivePuzzleDate } from "./archive-puzzle";

interface TodaysPuzzle {
  date: string;
  number: number;
  definition: AnagramPuzzle;
}

/** Today's Wordsmith puzzle, open in the page, as the player's browser sees it. */
const test = base.extend<{ today: TodaysPuzzle }>({
  today: async ({ page }, provide) => {
    await openWordsmith(page);
    await provide(await todaysPuzzle(page));
  },
});

const progress = (page: Page) => page.getByRole("region", { name: "Progress" });
const feedback = (page: Page) => page.getByRole("status", { name: "Word feedback" });
const currentWord = (page: Page) => page.getByRole("status", { name: "Current word" });
const foundWords = (page: Page) => page.getByRole("region", { name: "Found words" });
const letterTile = (page: Page, letter: string) =>
  page.getByRole("group", { name: "Letters" }).getByRole("button", { name: letter, exact: true });

async function openWordsmith(page: Page, path = "/anagram") {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function todaysPuzzle(page: Page): Promise<TodaysPuzzle> {
  const { games } = await (await page.request.get("/api/v1/games")).json();
  const { date } = games.find((game: { slug: string }) => game.slug === "anagram").today;
  const { puzzle } = await (await page.request.get(`/api/v1/games/anagram/puzzles/${date}`)).json();
  return { date, number: puzzle.number, definition: puzzle.definition };
}

function shortestWord(puzzle: AnagramPuzzle): string {
  return puzzle.words.filter((word) => !isPangram(word)).toSorted((a, b) => a.length - b.length)[0]!;
}

async function enterWord(page: Page, word: string) {
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");
}

async function tapLetters(page: Page, word: string) {
  for (const letter of word) {
    // oxlint-disable-next-line no-await-in-loop -- taps must happen in order
    await letterTile(page, letter).click();
  }
}

async function expectFoundWords(page: Page, isMobile: boolean, words: string[]) {
  const summary = `You have found ${words.length} ${words.length === 1 ? "word" : "words"}`;
  if (isMobile) await foundWords(page).getByRole("button", { name: summary }).click();
  else await expect(foundWords(page).getByRole("heading", { name: summary })).toBeVisible();
  await expect(foundWords(page).getByRole("listitem")).toHaveText(words.toSorted());
}

test("today's puzzle is shown with its number and date", async ({ page, today }) => {
  const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${today.date}T00:00:00Z`),
  );

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Wordsmith #${today.number} · ${shortDate}`);
  await expect(page).toHaveTitle(`Wordsmith #${today.number} | Dailies`);
});

test("typing a pangram scores it with the bonus and moves towards the next milestone", async ({ page, today }) => {
  const pangram = today.definition.pangrams[0]!;
  const gettingGoing = milestoneThresholds(today.definition.maxScore)[1]!;
  await expect(progress(page)).toContainText("Score 0");
  await expect(progress(page)).toContainText(`${gettingGoing.points} points to Getting going`);

  await page.keyboard.type(pangram);
  await expect(currentWord(page)).toHaveText(pangram);
  await page.keyboard.press("Enter");

  await expect(feedback(page)).toHaveText(`Pangram! +${scoreWord(pangram)}`);
  await expect(currentWord(page)).toHaveText("");
  await expect(progress(page)).toContainText(`Score ${scoreWord(pangram)}`);
});

test("tapping letters finds a word and lists it", async ({ page, today, isMobile }) => {
  const word = shortestWord(today.definition);

  await tapLetters(page, word);
  await expect(currentWord(page)).toHaveText(word);
  await page.getByRole("button", { name: "Enter" }).click();

  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);
  await expectFoundWords(page, isMobile, [word]);
});

test("a word that isn't accepted explains why and scores nothing", async ({ page, today }) => {
  const { letters } = today.definition;
  const missingLetter = [..."abcdefghijklmnopqrstuvwxyz"].find((letter) => !letters.includes(letter))!;

  await enterWord(page, letters[0]!.repeat(5));
  await expect(feedback(page)).toHaveText("Not in the word list");

  await enterWord(page, letters.slice(0, 3).join(""));
  await expect(feedback(page)).toHaveText("Too short: words need at least 4 letters");

  await enterWord(page, missingLetter + letters.slice(0, 3).join(""));
  await expect(feedback(page)).toHaveText("Uses a letter that isn't in the puzzle");

  await expect(progress(page)).toContainText("Score 0");
});

test("finding the same word twice is rejected", async ({ page, today }) => {
  const word = shortestWord(today.definition);

  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);
  await enterWord(page, word);

  await expect(feedback(page)).toHaveText("Already found");
  await expect(progress(page)).toContainText(`Score ${scoreWord(word)}`);
});

test("delete removes the last letter and shuffle keeps the same letters", async ({ page, today }) => {
  await tapLetters(page, today.definition.letters.slice(0, 3).join(""));
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(currentWord(page)).toHaveText(today.definition.letters.slice(0, 2).join(""));

  await page.getByRole("button", { name: "Shuffle" }).click();

  const tiles = await page.getByRole("group", { name: "Letters" }).getByRole("button").allTextContents();
  expect(tiles.toSorted()).toEqual(today.definition.letters.toSorted());
});

test("found words are saved: after a reload they are still found", async ({ page, today, isMobile }) => {
  const word = shortestWord(today.definition);
  const saved = page.waitForResponse((response) => response.request().method() === "PUT" && response.ok());

  await enterWord(page, word);
  await saved;
  await page.reload();
  await page.waitForLoadState("networkidle");

  await expect(progress(page)).toContainText(`Score ${scoreWord(word)}`);
  await expectFoundWords(page, isMobile, [word]);
});

test("a word found while saving fails is kept in the browser and saved on the next visit", async ({
  page,
  today,
  isMobile,
}) => {
  const word = shortestWord(today.definition);
  await page.route("**/play", (route) => route.abort("internetdisconnected"));
  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);

  await page.unroute("**/play");
  const saved = page.waitForResponse((response) => response.request().method() === "PUT" && response.ok());
  await page.reload();
  await saved;

  await expectFoundWords(page, isMobile, [word]);
  const { play } = await (await page.request.get(`/api/v1/games/anagram/puzzles/${today.date}`)).json();
  expect(play.progress).toEqual({ foundWords: [word] });
});

test("without the Web Share API, sharing copies the result with the puzzle's number", async ({
  page,
  context,
  today,
  isMobile,
}) => {
  test.skip(isMobile, "The clipboard fallback is checked on desktop");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, "share"));
  await openWordsmith(page);

  await enterWord(page, shortestWord(today.definition));
  await page.getByRole("button", { name: "Share" }).click();

  await expect(page.getByText("Copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`Wordsmith #${today.number} · `);
  expect(copied).toContain(" · 1 word · ");
});

test("a puzzle older than the free week says the archive is coming soon", async ({ page }) => {
  const response = await page.goto(`/anagram/${archivePuzzleDate()}`);

  expect(response?.status()).toBe(403);
  await expect(page.getByRole("heading", { level: 1, name: "Archive coming soon" })).toBeVisible();
});
