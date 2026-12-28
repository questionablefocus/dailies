import { expect, type Page, test } from "@playwright/test";

// The practice puzzle's answer is "plank" and any five letters count as a guess.

test.beforeEach(async ({ page }) => {
  await useClipboardInsteadOfShareSheet(page);
  await page.goto("/word-guess");
  await expect(page.getByText("Practice")).toBeVisible();
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
});

test("a player sees feedback for each guess, solves the puzzle and copies their result", async ({ page }) => {
  await guess(page, "palms");

  const firstRow = page.getByRole("group", { name: "Guess 1" });
  await expect(firstRow.getByRole("img", { name: "P, correct" })).toBeVisible();
  await expect(firstRow.getByRole("img", { name: "A, in the word, wrong place" })).toBeVisible();
  await expect(firstRow.getByRole("img", { name: "S, not in the word" })).toBeVisible();
  await expect(page.getByRole("button", { name: "P, correct" })).toBeVisible();
  await expect(page.getByRole("button", { name: "M, not in the word" })).toBeVisible();

  await guessOnScreen(page, "plank");

  await expect(page.getByRole("heading", { name: "Solved in 2 guesses" })).toBeVisible();
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByText("Copied")).toBeVisible();
  expect(await copiedText(page)).toBe(["Guesswork #0 2/6", "", "🟦🟧🟧⬛⬛", "🟦🟦🟦🟦🟦"].join("\n"));
});

test("a guess that is too short is rejected with a message", async ({ page }) => {
  await page.keyboard.type("pla");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status").getByText("Not enough letters")).toBeVisible();
  await expect(page.getByRole("group", { name: "Guess 1" }).getByRole("img", { name: "A" })).toBeVisible();

  await page.keyboard.press("Backspace");
  await expect(page.getByRole("group", { name: "Guess 1" }).getByRole("img", { name: "empty" })).toHaveCount(3);
});

test("a player who runs out of guesses is shown the answer", async ({ page }) => {
  for (const word of ["sound", "fight", "query", "civic", "tempo", "boxes"]) {
    // Guesses are made one after another, like a player would.
    // oxlint-disable-next-line no-await-in-loop
    await guess(page, word);
  }

  await expect(page.getByRole("heading", { name: "Out of guesses" })).toBeVisible();
  await expect(page.getByText("The word was plank")).toBeVisible();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
});

async function guess(page: Page, word: string) {
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");
}

async function guessOnScreen(page: Page, word: string) {
  const keyboard = page.getByRole("group", { name: "Keyboard" });
  for (const letter of word) {
    // oxlint-disable-next-line no-await-in-loop
    await keyboard.getByRole("button", { name: new RegExp(`^${letter}(,|$)`, "i") }).click();
  }
  await keyboard.getByRole("button", { name: "Enter" }).click();
}

/** Headless browsers vary in Web Share support, so tests take the clipboard path and record what was copied. */
async function useClipboardInsteadOfShareSheet(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          (window as unknown as { copiedText: string }).copiedText = text;
        },
      },
    });
  });
}

function copiedText(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as { copiedText: string }).copiedText);
}
