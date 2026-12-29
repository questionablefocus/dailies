import { expect, type Page, test } from "@playwright/test";

import type { GameSlug } from "../games/catalog";

const howToPlay = (page: Page, gameName: string) => page.getByRole("dialog", { name: `How to play ${gameName}` });
const helpButton = (page: Page) => page.getByRole("button", { name: "How to play" });

/** What each game shows for letters typed on a physical keyboard. */
interface GamePage {
  slug: GameSlug;
  name: string;
  expectTyped(page: Page, letters: string): Promise<void>;
}

const guessworkRow = (page: Page) => page.getByRole("group", { name: "Guess 1", exact: true }).getByRole("img");

const GAME_PAGES: readonly GamePage[] = [
  {
    slug: "word-guess",
    name: "Guesswork",
    async expectTyped(page, letters) {
      const tiles = guessworkRow(page);
      for (const [index, letter] of [...letters].entries()) {
        // oxlint-disable-next-line no-await-in-loop -- one tile after another
        await expect(tiles.nth(index)).toHaveAccessibleName(letter.toUpperCase());
      }
      await expect(
        page.getByRole("group", { name: "Guess 1", exact: true }).getByRole("img", { name: "empty" }),
      ).toHaveCount(5 - letters.length);
    },
  },
  {
    slug: "anagram",
    name: "Wordsmith",
    async expectTyped(page, letters) {
      await expect(page.getByRole("status", { name: "Current word" })).toHaveText(letters);
    },
  },
];

/** Types a letter and waits for the game to show it, which means the page is hydrated, then deletes it. */
async function waitUntilPlayable(page: Page, game: GamePage) {
  await expect(async () => {
    await page.keyboard.press("a");
    await game.expectTyped(page, "a");
  }).toPass();
  await page.keyboard.press("Backspace");
  await game.expectTyped(page, "");
}

for (const game of GAME_PAGES) {
  const { slug, name } = game;

  test.describe(`How to play ${name} on a first visit`, () => {
    // Nothing in this browser says the player has seen How to play yet.
    test.use({ storageState: { cookies: [], origins: [] } });

    test("opens by itself on the first visit only, and closes with Escape", async ({ page }) => {
      await page.goto(`/${slug}`);
      await expect(howToPlay(page, name)).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(howToPlay(page, name)).toBeHidden();

      await page.reload();
      await waitUntilPlayable(page, game);
      await expect(howToPlay(page, name)).toBeHidden();
    });
  });

  test.describe(`How to play ${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${slug}`);
      await waitUntilPlayable(page, game);
    });

    test("opens from the ? button and closes with its Close button, giving focus back", async ({ page }) => {
      await helpButton(page).click();
      await expect(howToPlay(page, name)).toBeVisible();
      await expect(howToPlay(page, name).getByRole("button", { name: "Close" })).toBeFocused();

      await howToPlay(page, name).getByRole("button", { name: "Close" }).click();
      await expect(howToPlay(page, name)).toBeHidden();
      await expect(helpButton(page)).toBeFocused();
    });

    test("once closed, typing goes to the game again", async ({ page }) => {
      await helpButton(page).click();
      await howToPlay(page, name).getByRole("button", { name: "Close" }).click();

      await page.keyboard.type("ab");

      await game.expectTyped(page, "ab");
    });

    test("typing while it's open leaves the game alone", async ({ page }) => {
      await helpButton(page).click();

      await page.keyboard.press("a");
      // Enter presses the focused Close button.
      await page.keyboard.press("Enter");

      await expect(howToPlay(page, name)).toBeHidden();
      await game.expectTyped(page, "");
    });
  });
}

test("How to play Guesswork shows what each tile colour means, with the board's own tiles", async ({ page }) => {
  await page.goto("/word-guess");
  await helpButton(page).click();
  const dialog = howToPlay(page, "Guesswork");

  await expect(dialog.getByRole("img", { name: "C, correct" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "L, in the word, wrong place" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "U, not in the word" })).toBeVisible();
  await expect(dialog).toContainText("in the right place (green)");
});
