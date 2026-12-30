import { expect } from "@playwright/test";

import { test } from "./support/test";

test("a player goes from the home page to a game, then to their stats", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: /Wordsmith/ }).click();
  await expect(page).toHaveURL("/anagram");
  await expect(page.getByRole("heading", { level: 1, name: "Wordsmith" })).toBeVisible();

  await page.getByRole("link", { name: "Stats" }).click();

  await expect(page).toHaveURL("/stats");
  await expect(page.getByRole("heading", { level: 1, name: "Your stats" })).toBeVisible();
  await expect(page.getByText("No stats yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Play Guesswork" })).toBeVisible();
});
