import { expect, type Page, test } from "@playwright/test";

const progress = (page: Page) => page.getByRole("region", { name: "Progress" });
const feedback = (page: Page) => page.getByRole("status", { name: "Word feedback" });
const milestone = (page: Page, name: string) => progress(page).getByRole("heading", { name });
const currentWord = (page: Page) => page.getByRole("status", { name: "Current word" });
const letterTile = (page: Page, letter: string) =>
  page.getByRole("group", { name: "Letters" }).getByRole("button", { name: letter, exact: true });

async function tapLetters(page: Page, word: string) {
  for (const letter of word) {
    // oxlint-disable-next-line no-await-in-loop -- taps must happen in order
    await letterTile(page, letter).click();
  }
}

async function tileLetters(page: Page): Promise<string[]> {
  return page.getByRole("group", { name: "Letters" }).getByRole("button").allTextContents();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/anagram");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1, name: "Wordsmith" })).toBeVisible();
  await expect(page.getByText("Practice", { exact: true })).toBeVisible();
});

test("typing a pangram scores it and moves towards the next milestone", async ({ page }) => {
  await expect(milestone(page, "Warming up")).toBeVisible();
  await expect(progress(page)).toContainText("Score 0");
  await expect(progress(page)).toContainText("15 points to Getting going");

  await page.keyboard.type("central");
  await expect(currentWord(page)).toHaveText("central");
  await page.keyboard.press("Enter");

  await expect(feedback(page)).toHaveText("Pangram! +14");
  await expect(currentWord(page)).toHaveText("");
  await expect(progress(page)).toContainText("Score 14");
  await expect(progress(page)).toContainText("1 point to Getting going");
});

test("tapping letters finds a word, and reaching a milestone shows its name", async ({ page, isMobile }) => {
  await page.keyboard.type("central");
  await page.keyboard.press("Enter");

  await tapLetters(page, "care");
  await expect(currentWord(page)).toHaveText("care");
  await page.getByRole("button", { name: "Enter" }).click();

  await expect(feedback(page)).toHaveText("Nice! +1");
  await expect(milestone(page, "Getting going")).toBeVisible();
  await expect(progress(page)).toContainText("Score 15");

  const foundWords = page.getByRole("region", { name: "Found words" });
  if (isMobile) await foundWords.getByRole("button", { name: "You have found 2 words" }).click();
  else await expect(foundWords.getByRole("heading", { name: "You have found 2 words" })).toBeVisible();
  await expect(foundWords.getByRole("listitem")).toHaveText(["care", "central"]);
});

test("a word that isn't accepted explains why and scores nothing", async ({ page }) => {
  await page.keyboard.type("clare");
  await page.keyboard.press("Enter");
  await expect(feedback(page)).toHaveText("Not in the word list");

  await page.keyboard.type("tea");
  await page.keyboard.press("Enter");
  await expect(feedback(page)).toHaveText("Too short: words need at least 4 letters");

  await page.keyboard.type("cartx");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("s");
  await page.keyboard.press("Enter");
  await expect(feedback(page)).toHaveText("Uses a letter that isn't in the puzzle");

  await expect(progress(page)).toContainText("Score 0");
});

test("finding the same word twice is rejected", async ({ page }) => {
  await page.keyboard.type("rate");
  await page.keyboard.press("Enter");
  await expect(feedback(page)).toHaveText("Nice! +1");

  await page.keyboard.type("rate");
  await page.keyboard.press("Enter");
  await expect(feedback(page)).toHaveText("Already found");
  await expect(progress(page)).toContainText("Score 1");
});

test("delete removes the last letter", async ({ page }) => {
  await tapLetters(page, "nea");
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(currentWord(page)).toHaveText("ne");
});

test("shuffle reorders the tiles but keeps the same letters", async ({ page }) => {
  const before = await tileLetters(page);
  expect(before).toHaveLength(7);

  await page.getByRole("button", { name: "Shuffle" }).click();

  const after = await tileLetters(page);
  expect(after.toSorted()).toEqual(before.toSorted());
});

test("without the Web Share API, sharing copies the result to the clipboard", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "The clipboard fallback is checked on desktop");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, "share"));
  await page.reload();
  await page.waitForLoadState("networkidle");

  await page.keyboard.type("central");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Share" }).click();

  await expect(page.getByText("Copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Wordsmith #0 · Warming up · 1 word · 14 pts");
});
