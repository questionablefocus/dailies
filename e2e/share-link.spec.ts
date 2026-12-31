import { expect } from "@playwright/test";

import { shortDate } from "./support/daily-puzzle";
import { expectGuessInRow, guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { howToPlaySeen } from "./support/how-to-play";
import { recordWebShares, sharedData } from "./support/share";
import { test } from "./support/test";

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
  await expect.poll(async () => (await sharedData(page))?.url).toBe(link);
  const text = (await sharedData(page))?.text;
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
  const newVisitor = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    storageState: howToPlaySeen(baseURL!),
  });
  try {
    const visitorPage = await newVisitor.newPage();

    await openGuesswork(visitorPage, `/word-guess/${today.date}`);

    await expect(visitorPage.getByRole("heading", { level: 1 })).toHaveText(`Guesswork · ${shortDate(today.date)}`);
    await guess(visitorPage, today.wrongGuesses[0]!);
    await expectGuessInRow(visitorPage, 1, today.wrongGuesses[0]!);
  } finally {
    await newVisitor.close();
  }
});
