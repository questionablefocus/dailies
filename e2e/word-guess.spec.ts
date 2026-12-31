import { expect, type Page } from "@playwright/test";

import { flushProgressSave, hidePage, progressSaved, saveProgressViaApi, shortDate } from "./support/daily-puzzle";
import {
  expectGuessInRow,
  guess,
  openGuesswork,
  reloadGuesswork,
  row,
  savedGuesses,
  test,
  todaysGuesswork,
} from "./support/guesswork";
import { howToPlaySeen } from "./support/how-to-play";
import { copiedText, copyInsteadOfSharing } from "./support/share";
import { test as base } from "./support/test";

base(
  "today's puzzle shows its date, and solving it shares the result with its number and link and survives a reload",
  async ({ page, baseURL }) => {
    await copyInsteadOfSharing(page);
    await openGuesswork(page);
    const today = await todaysGuesswork(page);

    const title = `Guesswork · ${shortDate(today.date)}`;
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page).toHaveTitle(`${title} | Dailies`);

    const [firstGuess] = today.wrongGuesses;
    await guess(page, firstGuess!);
    await expectGuessInRow(page, 1, firstGuess!);

    const saved = progressSaved(page, today.date);
    await guessOnScreen(page, today.answer);
    await saved;

    await expect(page.getByRole("heading", { name: "Solved in 2 guesses" })).toBeVisible();
    await page.getByRole("button", { name: "Share" }).click();
    await expect(page.getByText("Copied")).toBeVisible();
    const copied = (await copiedText(page)) ?? "";
    expect(copied).toMatch(new RegExp(`^Guesswork #${today.number} 2/6\n`));
    expect(copied.endsWith(`\n${baseURL}/word-guess/${today.date}`)).toBe(true);

    await page.reload();
    await expect(page.getByRole("heading", { name: "Solved in 2 guesses" })).toBeVisible();
    await expect(row(page, 2).getByRole("img", { name: /correct/ })).toHaveCount(5);
  },
);

test("a guess that is too short is rejected with a message", async ({ page, today: _today }) => {
  await page.keyboard.type("pla");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status").getByText("Not enough letters")).toBeVisible();
  await expect(row(page, 1).getByRole("img", { name: "A" })).toBeVisible();

  await page.keyboard.press("Backspace");
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(3);
});

test("a physical Delete is left to the browser, while Backspace removes the last letter", async ({
  page,
  today: _today,
}) => {
  await page.keyboard.type("pla");
  await page.keyboard.press("Delete");
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(2);

  await page.keyboard.press("Backspace");
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(3);
});

test("a letter typed with Ctrl or Cmd is left to the browser", async ({ page, today: _today }) => {
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Alt+a");
  await page.keyboard.press("b");

  await expect(row(page, 1).getByRole("img", { name: "B" })).toBeVisible();
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(4);
});

test("a word that isn't in the word list is rejected", async ({ page, today: _today }) => {
  await guess(page, "qzxvj");

  await expect(page.getByRole("status").getByText("Not in word list")).toBeVisible();
});

base(
  "a player who runs out of guesses sees the answer, shares X/6, and still sees the loss after a reload",
  async ({ page, baseURL }) => {
    await copyInsteadOfSharing(page);
    await openGuesswork(page);
    const today = await todaysGuesswork(page);

    const saved = progressSaved(page, today.date);
    for (const word of today.wrongGuesses) {
      // oxlint-disable-next-line no-await-in-loop -- guesses happen one after another
      await guess(page, word);
    }
    await saved;

    await expect(page.getByRole("heading", { name: "Out of guesses" })).toBeVisible();
    await expect(page.getByText(`The word was ${today.answer}`)).toBeVisible();

    await page.getByRole("button", { name: "Share" }).click();
    await expect(page.getByText("Copied")).toBeVisible();
    const copied = (await copiedText(page)) ?? "";
    expect(copied).toMatch(new RegExp(`^Guesswork #${today.number} X/6\n`));
    expect(copied.endsWith(`\n${baseURL}/word-guess/${today.date}`)).toBe(true);

    await page.reload();
    await expect(page.getByRole("heading", { name: "Out of guesses" })).toBeVisible();
    await expect(page.getByText(`The word was ${today.answer}`)).toBeVisible();
  },
);

test("when two devices guess differently, the second is shown the guesses that were saved first", async ({
  page,
  context,
  browser,
  baseURL,
  extraHTTPHeaders,
  today,
}) => {
  const [firstTabGuess, otherTabGuess] = today.wrongGuesses;
  const otherDevice = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    storageState: howToPlaySeen(baseURL!),
  });
  try {
    await otherDevice.addCookies(await context.cookies());
    const otherTab = await otherDevice.newPage();
    await openGuesswork(otherTab);

    await guess(page, firstTabGuess!);
    await flushProgressSave(page, today.date);
    const refused = otherTab.waitForResponse(
      (response) => response.url().endsWith("/play") && response.status() === 409,
    );
    await guess(otherTab, otherTabGuess!);
    await hidePage(otherTab);
    await refused;

    await expectGuessInRow(otherTab, 1, firstTabGuess!);
    expect(await savedGuesses(page, today.date)).toEqual([firstTabGuess]);
  } finally {
    await otherDevice.close();
  }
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

  // Either tab may send this browser's unsent progress first when back online.
  await expect.poll(() => savedGuesses(page, today.date)).toEqual([firstTabGuess]);
});

test("offline, a tab that fell behind can't rewind the tab that's ahead", async ({ page, context, today }) => {
  const [first, second, staleTabGuess, third] = today.wrongGuesses;
  const staleTab = await context.newPage();
  await openGuesswork(staleTab);
  // Save from elsewhere so `staleTab` hasn't seen these guesses via browser storage, then reload `page` to get ahead,
  // waiting for its word list so it can guess offline.
  await saveProgressViaApi(page, "word-guess", today.date, { guesses: [first, second] });
  await reloadGuesswork(page);
  await expectGuessInRow(page, 2, second!);
  await context.setOffline(true);

  await guess(staleTab, staleTabGuess!);
  await expectGuessInRow(staleTab, 1, staleTabGuess!);
  await guess(page, third!);

  await expectGuessInRow(page, 1, first!);
  await expectGuessInRow(page, 3, third!);
  await context.setOffline(false);
  // Either tab may send this browser's unsent progress first when back online.
  await expect.poll(() => savedGuesses(page, today.date)).toEqual([first, second, third]);
});

test("guesses made offline are saved once the browser is back online", async ({ page, context, today }) => {
  const [offlineGuess] = today.wrongGuesses;
  await context.setOffline(true);
  await guess(page, offlineGuess!);
  await expectGuessInRow(page, 1, offlineGuess!);

  const saved = progressSaved(page, today.date);
  await context.setOffline(false);
  await saved;

  expect(await savedGuesses(page, today.date)).toEqual([offlineGuess]);
});

/**
 * Opens Guesswork while the word-list chunk is blocked. Online, a missing chunk reloads the page once (as after a
 * deploy); this waits for both failed attempts and post-reload hydration before returning.
 */
async function openGuessworkWithoutWordList(page: Page) {
  let failedRequests = 0;
  const WORD_LIST = "**/word-guess-guesses-*.js";
  page.on("requestfailed", (request) => {
    if (request.url().includes("word-guess-guesses")) failedRequests += 1;
  });
  let aborted = 0;
  await page.route(WORD_LIST, (route) => {
    aborted += 1;
    return route.abort("internetdisconnected");
  });
  await page.goto("/word-guess");
  await expect.poll(() => failedRequests, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
  await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  return {
    aborted: () => aborted,
    failedRequests: () => failedRequests,
    unroute: () => page.unroute(WORD_LIST),
  };
}

base("the board doesn't wait for the word list, and a guess made without it can be tried again", async ({ page }) => {
  const today = await todaysGuesswork(page);
  const wordList = await openGuessworkWithoutWordList(page);

  const [word] = today.wrongGuesses;
  const failedBeforeGuess = wordList.failedRequests();
  await guess(page, word!);
  await expect(page.getByRole("status").getByText("Couldn't load the word list")).toBeVisible();
  // Submitting while unavailable also kicks off a retry attempt; wait for that blocked attempt to settle back to unavailable.
  await expect.poll(() => wordList.failedRequests()).toBeGreaterThan(failedBeforeGuess);
  expect(wordList.aborted()).toBeGreaterThanOrEqual(3);

  await wordList.unroute();
  const listLoaded = page.waitForResponse((response) => response.url().includes("word-guess-guesses") && response.ok());
  await page.keyboard.press("Enter");
  await (await listLoaded).finished();
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.keyboard.press("Enter");
  await expectGuessInRow(page, 1, word!);
});

base(
  "a word list that failed to load reloads automatically when the browser comes back online",
  async ({ page, context }) => {
    const today = await todaysGuesswork(page);
    const wordList = await openGuessworkWithoutWordList(page);

    const [word] = today.wrongGuesses;
    const failedBeforeGuess = wordList.failedRequests();
    await guess(page, word!);
    await expect(page.getByRole("status").getByText("Couldn't load the word list")).toBeVisible();
    await expect.poll(() => wordList.failedRequests()).toBeGreaterThan(failedBeforeGuess);
    expect(wordList.aborted()).toBeGreaterThanOrEqual(3);

    await wordList.unroute();
    await context.setOffline(true);
    const listLoaded = page.waitForResponse(
      (response) => response.url().includes("word-guess-guesses") && response.ok(),
    );
    await context.setOffline(false);
    await (await listLoaded).finished();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

    await page.keyboard.press("Enter");
    await expectGuessInRow(page, 1, word!);
  },
);

async function guessOnScreen(page: Page, word: string) {
  const keyboard = page.getByRole("group", { name: "Keyboard" });
  for (const letter of word) {
    // oxlint-disable-next-line no-await-in-loop
    await keyboard.getByRole("button", { name: new RegExp(`^${letter}(,|$)`, "i") }).click();
  }
  await keyboard.getByRole("button", { name: "Enter" }).click();
}
