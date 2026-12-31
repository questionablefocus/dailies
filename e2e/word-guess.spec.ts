import { expect, type Page } from "@playwright/test";

import { progressSaved, shortDate } from "./support/daily-puzzle";
import {
  type DailyGuesswork,
  expectGuessInRow,
  guess,
  openGuesswork,
  row,
  savedGuesses,
  todaysGuesswork,
} from "./support/guesswork";
import { test as base } from "./support/test";

/** Every test starts on today's Guesswork page, knowing today's puzzle as the player's browser sees it. */
const test = base.extend<{ today: DailyGuesswork }>({
  today: [
    async ({ page }, provide) => {
      await shareByClipboard(page);
      await openGuesswork(page);
      await provide(await todaysGuesswork(page));
    },
    { auto: true },
  ],
});

test("today's puzzle is shown with its date, not its number", async ({ page, today }) => {
  const title = `Guesswork · ${shortDate(today.date)}`;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page).toHaveTitle(`${title} | Dailies`);
});

test("a player solves the puzzle, shares the result with its number and link, and still sees it solved after a reload", async ({
  page,
  baseURL,
  today,
}) => {
  const [firstGuess] = today.wrongGuesses;
  await guess(page, firstGuess!);
  await expectGuessInRow(page, 1, firstGuess!);

  const saved = progressSaved(page, today.date);
  await guessOnScreen(page, today.answer);
  await saved;

  await expect(page.getByRole("heading", { name: "Solved in 2 guesses" })).toBeVisible();
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByText("Copied")).toBeVisible();
  const copied = await copiedText(page);
  expect(copied).toMatch(new RegExp(`^Guesswork #${today.number} 2/6\n`));
  expect(copied.endsWith(`\n${baseURL}/word-guess/${today.date}`)).toBe(true);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Solved in 2 guesses" })).toBeVisible();
  await expect(row(page, 2).getByRole("img", { name: /correct/ })).toHaveCount(5);
});

test("a guess that is too short is rejected with a message", async ({ page }) => {
  await page.keyboard.type("pla");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status").getByText("Not enough letters")).toBeVisible();
  await expect(row(page, 1).getByRole("img", { name: "A" })).toBeVisible();

  await page.keyboard.press("Backspace");
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(3);
});

test("a physical Delete is left to the browser, while Backspace removes the last letter", async ({ page }) => {
  await page.keyboard.type("pla");
  await page.keyboard.press("Delete");
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(2);

  await page.keyboard.press("Backspace");
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(3);
});

test("a letter typed with Ctrl or Cmd is left to the browser", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Alt+a");
  await page.keyboard.press("b");

  await expect(row(page, 1).getByRole("img", { name: "B" })).toBeVisible();
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(4);
});

test("a word that isn't in the word list is rejected", async ({ page }) => {
  await guess(page, "qzxvj");

  await expect(page.getByRole("status").getByText("Not in word list")).toBeVisible();
});

test("a player who runs out of guesses is shown the answer", async ({ page, today }) => {
  for (const word of today.wrongGuesses) {
    // Guesses are made one after another, like a player would.
    // oxlint-disable-next-line no-await-in-loop
    await guess(page, word);
  }

  await expect(page.getByRole("heading", { name: "Out of guesses" })).toBeVisible();
  await expect(page.getByText(`The word was ${today.answer}`)).toBeVisible();
});

test("when two devices guess differently, the second is shown the guesses that were saved first", async ({
  page,
  context,
  browser,
  baseURL,
  extraHTTPHeaders,
  today,
}) => {
  const [firstTabGuess, otherTabGuess] = today.wrongGuesses;
  const otherDevice = await browser.newContext({ baseURL, extraHTTPHeaders });
  await otherDevice.addCookies(await context.cookies());
  const otherTab = await otherDevice.newPage();
  await openGuesswork(otherTab);

  const saved = progressSaved(page, today.date);
  await guess(page, firstTabGuess!);
  await saved;
  const refused = otherTab.waitForResponse((response) => response.url().endsWith("/play") && response.status() === 409);
  await guess(otherTab, otherTabGuess!);
  await refused;

  await expectGuessInRow(otherTab, 1, firstTabGuess!);
  expect(await savedGuesses(page, today.date)).toEqual([firstTabGuess]);
  await otherDevice.close();
});

test("when two tabs are open offline, a guess in one tab appears in the other and is saved when back online", async ({
  page,
  context,
  today,
}) => {
  const [firstTabGuess] = today.wrongGuesses;
  const otherTab = await context.newPage();
  await openGuesswork(otherTab);
  await context.setOffline(true);

  await guess(page, firstTabGuess!);
  await expectGuessInRow(page, 1, firstTabGuess!);
  await expectGuessInRow(otherTab, 1, firstTabGuess!);

  await context.setOffline(false);

  await expect.poll(() => savedGuesses(page, today.date)).toEqual([firstTabGuess]);
});

test("offline, a tab that fell behind can't rewind the tab that's ahead", async ({ page, context, today }) => {
  const [first, second, staleTabGuess, third] = today.wrongGuesses;
  const staleTab = await context.newPage();
  await openGuesswork(staleTab);
  // Save from elsewhere so `staleTab` hasn't seen these guesses via browser storage, then reopen `page` to get ahead,
  // waiting for its word list so it can guess offline.
  const ahead = await page.request.put(`/api/v1/games/word-guess/puzzles/${today.date}/play`, {
    data: { progress: { guesses: [first, second] }, localDate: today.date },
  });
  expect(ahead.ok()).toBe(true);
  await openGuesswork(page);
  await expectGuessInRow(page, 2, second!);
  await context.setOffline(true);

  await guess(staleTab, staleTabGuess!);
  await expectGuessInRow(staleTab, 1, staleTabGuess!);
  await guess(page, third!);

  await expectGuessInRow(page, 1, first!);
  await expectGuessInRow(page, 3, third!);
  await context.setOffline(false);
  await expect.poll(() => savedGuesses(page, today.date)).toEqual([first, second, third]);
});

test("guesses made offline are saved once the browser is back online", async ({ page, context, today }) => {
  const [offlineGuess] = today.wrongGuesses;
  await context.setOffline(true);
  await guess(page, offlineGuess!);
  await expectGuessInRow(page, 1, offlineGuess!);

  await context.setOffline(false);

  await expect.poll(() => savedGuesses(page, today.date)).toEqual([offlineGuess]);
});

test("the board doesn't wait for the word list, and a guess made without it can be tried again", async ({
  context,
  today,
}) => {
  const page = await context.newPage();
  // Vite names the word list's chunk after its file, with a content hash: word-guess-guesses-<hash>.js.
  const WORD_LIST = "**/word-guess-guesses-*.js";
  let wordListRequests = 0;
  await page.route(WORD_LIST, (route) => {
    wordListRequests += 1;
    return route.abort("internetdisconnected");
  });
  await page.goto("/word-guess");
  // Online, a chunk that fails reloads the page once, as after a deploy; the reloaded page then plays without the list.
  await expect.poll(() => wordListRequests, { timeout: 10_000 }).toBe(2);
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();

  const [word] = today.wrongGuesses;
  await page.keyboard.type(word!);
  // Until the reloaded page has given up on the list, Enter says it's still loading.
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").getByText("Couldn't load the word list")).toBeVisible({ timeout: 1_000 });
  }).toPass();

  await page.unroute(WORD_LIST);
  // The first Enter after a failed load tries again; once the list is in, Enter submits the guess.
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(row(page, 1).getByRole("img").first()).toHaveAccessibleName(/, /, { timeout: 1_000 });
  }).toPass();
  await expectGuessInRow(page, 1, word!);
});

async function guessOnScreen(page: Page, word: string) {
  const keyboard = page.getByRole("group", { name: "Keyboard" });
  for (const letter of word) {
    // oxlint-disable-next-line no-await-in-loop
    await keyboard.getByRole("button", { name: new RegExp(`^${letter}(,|$)`, "i") }).click();
  }
  await keyboard.getByRole("button", { name: "Enter" }).click();
}

/** Headless browsers vary in Web Share support, so tests take the clipboard path and record what was copied. */
async function shareByClipboard(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          (window as unknown as { copiedText: string }).copiedText = text;
        },
      },
    });
  });
}

function copiedText(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as { copiedText: string }).copiedText);
}
