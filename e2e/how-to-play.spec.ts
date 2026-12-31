import { expect, type Page } from "@playwright/test";

import type { AnagramPuzzle } from "../games/anagram/puzzle";
import type { GameSlug } from "../games/catalog";
import { OPERATOR_NAMES } from "../games/target/steps";
import { puzzleFor, todaysDate } from "./support/daily-puzzle";
import { guessOnceTheWordListLoads, openGuesswork, row } from "./support/guesswork";
import { cell as sudokuCell, emptyCells, openSudoku, sudokuPuzzle } from "./support/sudoku";
import { modeSwitch, openSumStrike } from "./support/sum-strike";
import { numberTiles, openTarget } from "./support/target";
import { test } from "./support/test";
import { openWordsmith, shortestWord } from "./support/wordsmith";

const howToPlay = (page: Page, gameName: string) => page.getByRole("dialog", { name: `How to play ${gameName}` });
const helpButton = (page: Page) => page.getByRole("button", { name: "How to play" });

interface GameModalSpec {
  slug: GameSlug;
  name: string;
  open(page: Page): Promise<void>;
  /** Sets up any pre-condition before opening How to play and presses physical keys that would affect the game if not isolated. */
  pressGameKeysWhileOpen(page: Page): Promise<() => Promise<void>>;
}

const GAME_MODALS: readonly GameModalSpec[] = [
  {
    slug: "word-guess",
    name: "Guesswork",
    open: (page) => openGuesswork(page),
    async pressGameKeysWhileOpen(page) {
      await helpButton(page).click();
      await page.keyboard.press("a");
      return async () => {
        await expect(row(page, 1).getByRole("img", { name: "empty" })).toHaveCount(5);
      };
    },
  },
  {
    slug: "anagram",
    name: "Wordsmith",
    open: (page) => openWordsmith(page),
    async pressGameKeysWhileOpen(page) {
      await helpButton(page).click();
      await page.keyboard.press("a");
      return async () => {
        await expect(page.getByLabel("Current word")).toHaveText("");
      };
    },
  },
  {
    slug: "target",
    name: "Target",
    open: (page) => openTarget(page),
    async pressGameKeysWhileOpen(page) {
      await numberTiles(page).first().click();
      await expect(numberTiles(page).first()).toHaveAttribute("aria-pressed", "true");
      await helpButton(page).click();
      await page.keyboard.type("+");
      await page.keyboard.press("Backspace");
      return async () => {
        await expect(page.getByRole("button", { name: OPERATOR_NAMES["+"], exact: true })).toHaveAttribute(
          "aria-pressed",
          "false",
        );
        await expect(numberTiles(page).first()).toHaveAttribute("aria-pressed", "true");
      };
    },
  },
  {
    slug: "sum-strike",
    name: "Sum Strike",
    open: (page) => openSumStrike(page),
    async pressGameKeysWhileOpen(page) {
      await expect(modeSwitch(page)).not.toBeChecked();
      await helpButton(page).click();
      await page.keyboard.press("o");
      return async () => {
        await expect(modeSwitch(page)).not.toBeChecked();
      };
    },
  },
  {
    slug: "sudoku",
    name: "Sudoku",
    open: (page) => openSudoku(page),
    async pressGameKeysWhileOpen(page) {
      const today = await sudokuPuzzle(page, await todaysDate(page, "sudoku"));
      const [firstEmpty] = emptyCells(today.definition);
      await sudokuCell(page, firstEmpty!).click();
      await helpButton(page).click();
      await page.keyboard.press("n");
      await page.keyboard.press("5");
      return async () => {
        await expect(page.getByRole("button", { name: "Notes", exact: true })).toHaveAttribute("aria-pressed", "false");
        await expect(sudokuCell(page, firstEmpty!)).toHaveAccessibleName(/^empty, row /);
      };
    },
  },
];

for (const game of GAME_MODALS) {
  const { slug, name } = game;

  test.describe(`How to play ${name} on a first visit`, () => {
    // Nothing in this browser says the player has seen How to play yet.
    test.use({ storageState: { cookies: [], origins: [] } });

    test("opens by itself on the first visit only, and closes with Escape", async ({ page }) => {
      await page.goto(`/${slug}`);
      await expect(howToPlay(page, name)).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(howToPlay(page, name)).toBeHidden();

      await game.open(page);
      await expect(howToPlay(page, name)).toBeHidden();
    });
  });

  test.describe(`How to play ${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await game.open(page);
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

    test("physical keyboard shortcuts are isolated while the modal is open", async ({ page }) => {
      const verifyUntouched = await game.pressGameKeysWhileOpen(page);
      await expect(howToPlay(page, name)).toBeVisible();

      // Enter presses the focused Close button.
      await page.keyboard.press("Enter");

      await expect(howToPlay(page, name)).toBeHidden();
      await verifyUntouched();
    });
  });
}

test("after closing How to play Guesswork with the mouse, a word typed afterwards submits with Enter", async ({
  page,
}) => {
  await openGuesswork(page);
  await helpButton(page).click();
  await howToPlay(page, "Guesswork").getByRole("button", { name: "Close" }).click();
  await expect(howToPlay(page, "Guesswork")).toBeHidden();

  await guessOnceTheWordListLoads(page, "sound");

  await expect(howToPlay(page, "Guesswork")).toBeHidden();
});

test("after closing How to play Wordsmith with the mouse, a word typed afterwards submits with Enter", async ({
  page,
}) => {
  await openWordsmith(page);
  await helpButton(page).click();
  await howToPlay(page, "Wordsmith").getByRole("button", { name: "Close" }).click();
  await expect(howToPlay(page, "Wordsmith")).toBeHidden();

  const date = await todaysDate(page, "anagram");
  const word = shortestWord((await puzzleFor<AnagramPuzzle>(page, "anagram", date)).definition);
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status", { name: "Word feedback" })).toContainText("+");
  await expect(howToPlay(page, "Wordsmith")).toBeHidden();
});

test("after clicking Share mid-game in Wordsmith, a word typed afterwards is submitted with Enter", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.share = async () => {};
  });
  await openWordsmith(page);
  const date = await todaysDate(page, "anagram");
  const word = shortestWord((await puzzleFor<AnagramPuzzle>(page, "anagram", date)).definition);

  await page.getByRole("button", { name: "Share" }).click();
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status", { name: "Word feedback" })).toContainText("+");
});

test("How to play Guesswork shows what each tile colour means, with the board's own tiles", async ({ page }) => {
  await openGuesswork(page);
  await helpButton(page).click();
  const dialog = howToPlay(page, "Guesswork");

  await expect(dialog.getByRole("img", { name: "C, correct" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "L, in the word, wrong place" })).toBeVisible();
  await expect(dialog.getByRole("img", { name: "U, not in the word" })).toBeVisible();
  await expect(dialog).toContainText("in the right place (green)");
});
