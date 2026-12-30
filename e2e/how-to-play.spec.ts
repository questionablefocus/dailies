import { expect, type Page } from "@playwright/test";

import type { AnagramPuzzle } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import { puzzleFor, todaysDate } from "./support/daily-puzzle";
import { test } from "./support/test";
import { shortestWord } from "./support/wordsmith";

const howToPlay = (page: Page, gameName: string) => page.getByRole("dialog", { name: `How to play ${gameName}` });
const helpButton = (page: Page) => page.getByRole("button", { name: "How to play" });

/** What each game shows for letters typed on a physical keyboard. */
interface GamePage {
  slug: GameSlug;
  name: string;
  expectTyped(page: Page, letters: string): Promise<void>;
  /** Types a valid word, presses Enter, and checks the game took it as a guess or a found word. */
  submitAWord(page: Page): Promise<void>;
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
    async submitAWord(page) {
      await page.keyboard.type("sound");
      // Enter again if the guess had to wait for the word list.
      await expect(async () => {
        await page.keyboard.press("Enter");
        await expect(guessworkRow(page).first()).toHaveAccessibleName(/^S, /, { timeout: 1_000 });
      }).toPass();
    },
  },
  {
    slug: "anagram",
    name: "Wordsmith",
    async expectTyped(page, letters) {
      await expect(page.getByRole("status", { name: "Current word" })).toHaveText(letters);
    },
    async submitAWord(page) {
      const date = await todaysDate(page, "anagram");
      const word = shortestWord((await puzzleFor<AnagramPuzzle>(page, "anagram", date)).definition);
      await page.keyboard.type(word);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("status", { name: "Word feedback" })).toContainText("+");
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

    test("opened from the keyboard, closing gives focus back to the ? button", async ({ page }) => {
      await helpButton(page).focus();
      await page.keyboard.press("Enter");
      await expect(howToPlay(page, name)).toBeVisible();
      await expect(howToPlay(page, name).getByRole("button", { name: "Close" })).toBeFocused();

      await page.keyboard.press("Enter");

      await expect(howToPlay(page, name)).toBeHidden();
      await expect(helpButton(page)).toBeFocused();
    });

    test("opened and closed with the mouse, a word typed afterwards is submitted with Enter", async ({ page }) => {
      await helpButton(page).click();
      await howToPlay(page, name).getByRole("button", { name: "Close" }).click();
      await expect(howToPlay(page, name)).toBeHidden();

      await game.submitAWord(page);

      await expect(howToPlay(page, name)).toBeHidden();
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

test("after clicking Share mid-game in Wordsmith, a word typed afterwards is submitted with Enter", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.share = async () => {};
  });
  const wordsmith = GAME_PAGES.find((game) => game.slug === "anagram")!;
  await page.goto("/anagram");
  await waitUntilPlayable(page, wordsmith);

  await page.getByRole("button", { name: "Share" }).click();

  await wordsmith.submitAWord(page);
});

test("How to play Guesswork shows what each tile colour means, with the board's own tiles", async ({ page }) => {
  await page.goto("/word-guess");
  // A click before the page hydrates would do nothing.
  await waitUntilPlayable(
    page,
    GAME_PAGES.find((game) => game.slug === "word-guess")!,
  );
  await helpButton(page).click();
  const dialog = howToPlay(page, "Guesswork");

  await expect(dialog.getByRole("img", { name: "C, correct" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "L, in the word, wrong place" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "U, not in the word" })).toBeVisible();
  await expect(dialog).toContainText("in the right place (green)");
});
