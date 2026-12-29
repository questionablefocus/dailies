import { expect, test } from "@playwright/test";

import { games } from "../games/catalog";
import { toCalendarDate } from "../server/shared/calendar-date";
import { shortDate, timeZoneOnAnotherDate } from "./support/daily-puzzle";

test("the home page shows a card for each game, and a card opens its game", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("link", { name: "Dailies" })).toBeVisible();
  const guessworkCard = page.getByRole("link", { name: /Guesswork/ });
  await expect(guessworkCard).toBeVisible();
  await expect(guessworkCard).toContainText(/#\d+ · \w{3} \d{1,2} \w{3}/);
  await expect(guessworkCard).toContainText("Play");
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

/** A game launched with a first puzzle date still to come has no recent puzzles until that day. */
const gamesWithPuzzlesOut = games.filter((game) => game.firstPuzzleDate <= toCalendarDate(new Date()));

for (const game of gamesWithPuzzlesOut) {
  test(`a recent ${game.name} puzzle opens on its own page`, async ({ page }) => {
    await page.goto("/");
    const oldestRecent = page
      .getByRole("list", { name: `Recent ${game.name} puzzles` })
      .getByRole("link")
      .last();
    const date = (await oldestRecent.getAttribute("href"))?.split("/").at(-1) ?? "";
    const puzzleNumber = (await oldestRecent.textContent())?.match(/#(\d+)/)?.[1];

    await oldestRecent.click();

    await expect(page).toHaveURL(`/${game.slug}/${date}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `${game.name} #${puzzleNumber} · ${shortDate(date)}`,
    );
  });
}

test("on a first visit, the home page follows the player's own date once the browser has told the server its time zone", async ({
  browser,
  baseURL,
}) => {
  const { timeZone, localDate } = timeZoneOnAnotherDate();
  const context = await browser.newContext({ baseURL, timezoneId: timeZone });
  const page = await context.newPage();

  await page.goto("/");

  const newestRecentGuesswork = page.getByRole("list", { name: "Recent Guesswork puzzles" }).getByRole("link").first();
  await expect(newestRecentGuesswork).toHaveAttribute("href", `/word-guess/${localDate}`);
  await context.close();
});
