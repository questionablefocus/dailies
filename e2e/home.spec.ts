import { expect, test } from "@playwright/test";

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

// Fixme until /anagram/:date lands (#14): remove the fixme when rebasing onto it. Add a Guesswork row once
// /word-guess/:date lands.
test.fixme("a recent Wordsmith puzzle opens on its own page", async ({ page }) => {
  await page.goto("/");
  const newestWordsmith = page.getByRole("list", { name: "Recent Wordsmith puzzles" }).getByRole("link").first();
  const puzzleNumber = (await newestWordsmith.textContent())?.match(/#(\d+)/)?.[1];

  await newestWordsmith.click();

  await expect(page).toHaveURL(/^.*\/anagram\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(new RegExp(`^Wordsmith #${puzzleNumber} ·`));
});
