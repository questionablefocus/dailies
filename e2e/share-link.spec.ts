import { expect, type Page } from "@playwright/test";

import { gameBySlug } from "../games/catalog";
import { shortDate } from "./support/daily-puzzle";
import { expectGuessInRow, guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { test } from "./support/test";

interface SharedData {
  text?: string;
  url?: string;
}

/** Stands in for the Web Share API, recording what the page shares. */
async function recordWebShares(page: Page) {
  await page.addInitScript(() => {
    navigator.share = async (data?: ShareData) => {
      (window as unknown as { shared: ShareData | undefined }).shared = data;
    };
  });
}

function shared(page: Page): Promise<SharedData | undefined> {
  return page.evaluate(() => (window as unknown as { shared: SharedData | undefined }).shared);
}

test("a solved puzzle is shared as the result plus a link to that day's puzzle, given once", async ({
  page,
  baseURL,
}) => {
  await recordWebShares(page);
  await openGuesswork(page);
  const today = await todaysGuesswork(page);

  await guess(page, today.answer);
  await page.getByRole("button", { name: "Share" }).click();

  const link = `${baseURL}/word-guess/${today.date}`;
  await expect.poll(async () => (await shared(page))?.url).toBe(link);
  const text = (await shared(page))?.text;
  expect(text).toMatch(new RegExp(`^Guesswork #${today.number} 1/6\n`));
  expect(text).not.toContain(link);
});

test("someone opening a shared link for the first time lands on that puzzle and can play it", async ({
  browser,
  page,
  baseURL,
  extraHTTPHeaders,
}) => {
  await openGuesswork(page);
  const today = await todaysGuesswork(page);
  const newVisitor = await browser.newContext({ baseURL, extraHTTPHeaders });
  const visitorPage = await newVisitor.newPage();

  await openGuesswork(visitorPage, `/word-guess/${today.date}`);

  await expect(visitorPage.getByRole("heading", { level: 1 })).toHaveText(
    `Guesswork #${today.number} · ${shortDate(today.date)}`,
  );
  await guess(visitorPage, today.wrongGuesses[0]!);
  await expectGuessInRow(visitorPage, 1, today.wrongGuesses[0]!);
  await newVisitor.close();
});

test("a shared link unfurls as the game and date, with the game's tagline and the link", async ({ page, baseURL }) => {
  await openGuesswork(page);
  const { date } = await todaysGuesswork(page);

  await page.goto(`/word-guess/${date}`);

  const tag = (selector: string) => page.locator(`meta[${selector}]`).getAttribute("content");
  const title = `Guesswork · ${shortDate(date)}`;
  const description = `${gameBySlug["word-guess"].tagline} A new puzzle every day, free.`;
  expect(await tag('property="og:title"')).toBe(title);
  expect(await tag('property="og:description"')).toBe(description);
  expect(await tag('property="og:url"')).toBe(`${baseURL}/word-guess/${date}`);
  expect(await tag('property="og:site_name"')).toBe("Dailies");
  expect(await tag('name="twitter:card"')).toBe("summary");
  expect(await tag('name="twitter:title"')).toBe(title);
});
