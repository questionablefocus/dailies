import { expect, type Page, test } from "@playwright/test";

import { games } from "../games/catalog";

const howToPlay = (page: Page, gameName: string) => page.getByRole("dialog", { name: `How to play ${gameName}` });
const helpButton = (page: Page) => page.getByRole("button", { name: "How to play" });

for (const { slug, name } of games) {
  test.describe(`How to play ${name}`, () => {
    // A player's first visit: nothing in this browser says they've seen How to play yet.
    test.use({ storageState: { cookies: [], origins: [] } });

    test("opens by itself on the first visit only, and closes with Escape", async ({ page }) => {
      await page.goto(`/${slug}`);
      await expect(howToPlay(page, name)).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(howToPlay(page, name)).toBeHidden();

      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(howToPlay(page, name)).toBeHidden();
    });

    test("opens from the ? button and closes with its Close button, giving focus back", async ({ page }) => {
      await page.goto(`/${slug}`);
      await expect(howToPlay(page, name)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(howToPlay(page, name)).toBeHidden();

      await helpButton(page).click();
      await expect(howToPlay(page, name)).toBeVisible();
      await expect(howToPlay(page, name).getByRole("button", { name: "Close" })).toBeFocused();

      await howToPlay(page, name).getByRole("button", { name: "Close" }).click();
      await expect(howToPlay(page, name)).toBeHidden();
      await expect(helpButton(page)).toBeFocused();
    });
  });
}

test.describe("How to play Guesswork", () => {
  test("shows what each tile colour means, with the board's own tiles", async ({ page }) => {
    await page.goto("/word-guess");
    await helpButton(page).click();
    const dialog = howToPlay(page, "Guesswork");

    await expect(dialog.getByRole("img", { name: "C, correct" })).toBeVisible();
    await expect(dialog.getByRole("img", { name: "L, in the word, wrong place" })).toBeVisible();
    await expect(dialog.getByRole("img", { name: "U, not in the word" })).toBeVisible();
    await expect(dialog).toContainText("in the right place (green)");
  });
});
