import { expect } from "@playwright/test";

import { games } from "../games/catalog";
import { shortDate, timeZoneOnAnotherDate, todaysDate } from "./support/daily-puzzle";
import { test } from "./support/test";

test("the home page shows a card for each game, and a card opens its game", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("link", { name: "Dailies" })).toBeVisible();
  const guessworkCard = page.getByRole("link", { name: /Guesswork/ });
  await expect(guessworkCard).toBeVisible();
  await expect(guessworkCard).toContainText(/\w{3} \d{1,2} \w{3}\s*Play/);
  await expect(guessworkCard).not.toContainText("#");
  await expect(page.getByRole("link", { name: /Wordsmith/ })).toBeVisible();

  await guessworkCard.click();

  await expect(page).toHaveURL("/word-guess");
  await expect(page.getByRole("heading", { level: 1, name: "Guesswork" })).toBeVisible();
});

test("the home page lists the last week of each game's puzzles", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 2, name: "Recent puzzles" })).toBeVisible();
  const recentGuesswork = page.getByRole("list", { name: "Recent Guesswork puzzles" }).getByRole("link");
  await expect(recentGuesswork.first()).toHaveAttribute("href", /^\/word-guess\/\d{4}-\d{2}-\d{2}$/);
  const recentWordsmith = page.getByRole("list", { name: "Recent Wordsmith puzzles" }).getByRole("link");
  await expect(recentWordsmith.first()).toHaveAttribute("href", /^\/anagram\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText("Older puzzles: archive coming soon")).toBeVisible();
});

for (const game of games) {
  test(`a recent ${game.name} puzzle opens on its own page`, async ({ page }) => {
    test.skip((await todaysDate(page, game.slug)) < game.firstPuzzleDate, "There is no puzzle before the first day");
    await page.goto("/");
    const oldestRecent = page
      .getByRole("list", { name: `Recent ${game.name} puzzles` })
      .getByRole("link")
      .last();
    const date = (await oldestRecent.getAttribute("href"))?.split("/").at(-1) ?? "";

    await oldestRecent.click();

    await expect(page).toHaveURL(`/${game.slug}/${date}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      new RegExp(`^${game.name} #\\d+ · ${shortDate(date)}$`),
    );
  });
}

test("on a first visit, the home page follows the player's own date once the browser has told the server its time zone", async ({
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  const { timeZone, localDate } = timeZoneOnAnotherDate();
  const context = await browser.newContext({ baseURL, extraHTTPHeaders, timezoneId: timeZone });
  const page = await context.newPage();

  await page.goto("/");

  const newestRecentGuesswork = page.getByRole("list", { name: "Recent Guesswork puzzles" }).getByRole("link").first();
  await expect(newestRecentGuesswork).toHaveAttribute("href", `/word-guess/${localDate}`);
  await context.close();
});
