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
