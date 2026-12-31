import { type Browser, expect, type Page } from "@playwright/test";

import { flushProgressSave, progressSaved } from "./support/daily-puzzle";
import { guess, openGuesswork, savedGuesses, todaysGuesswork, waitUntilGuessworkReady } from "./support/guesswork";
import { howToPlaySeen } from "./support/how-to-play";
import { accountMenu, newEmail, signInFromTheHeader } from "./support/signing-in";
import { test } from "./support/test";

/** Runs `action` on another device (a fresh browser context), always closing it afterwards. */
async function withAnotherDevice(
  browser: Browser,
  baseURL: string,
  extraHTTPHeaders: Record<string, string>,
  action: (laptop: Page) => Promise<void>,
) {
  const context = await browser.newContext({ baseURL, extraHTTPHeaders, storageState: howToPlaySeen(baseURL) });
  try {
    await action(await context.newPage());
  } finally {
    await context.close();
  }
}

function guessworkCard(page: Page) {
  return page.getByRole("link", { name: /^Guesswork / });
}

/** Waits for Guesswork to be playable after `signInFromTheHeader(..., { from: "/word-guess" })` returns to it. */
async function signInOnGuesswork(page: Page, email: string) {
  await signInFromTheHeader(page, email, { from: "/word-guess" });
  await waitUntilGuessworkReady(page);
}

test("a player who played without an account signs in and keeps their streak", async ({ page }) => {
  await openGuesswork(page);
  const { answer, date } = await todaysGuesswork(page);
  const solveSaved = progressSaved(page, date);
  await guess(page, answer);
  await solveSaved;
  await page.goto("/");
  await expect(guessworkCard(page)).toContainText("1-day streak");

  await signInFromTheHeader(page, newEmail());

  await expect(guessworkCard(page)).toContainText("1-day streak");
  await expect(guessworkCard(page)).toContainText("Done");
});

test("a second device signs in to the account and carries on with the first device's play", async ({
  page,
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  const email = newEmail();
  await signInOnGuesswork(page, email);
  const { wrongGuesses, date } = await todaysGuesswork(page);
  await guess(page, wrongGuesses[0]!);
  await flushProgressSave(page, date);

  await withAnotherDevice(browser, baseURL!, extraHTTPHeaders!, async (laptop) => {
    await signInFromTheHeader(laptop, email, { from: "/word-guess" });

    await expect(
      laptop.getByRole("group", { name: "Guess 1", exact: true }).getByRole("img").first(),
    ).toHaveAccessibleName(new RegExp(`^${wrongGuesses[0]![0]!.toUpperCase()}, `));
  });
});

test("signing out first sends the moves the device hasn't saved yet, to the account", async ({
  page,
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  const email = newEmail();
  await signInOnGuesswork(page, email);
  const { wrongGuesses, date } = await todaysGuesswork(page);
  await guess(page, wrongGuesses[0]!);

  await accountMenu(page, email).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  expect(await savedGuesses(page, date)).toBeUndefined();
  await withAnotherDevice(browser, baseURL!, extraHTTPHeaders!, async (laptop) => {
    await signInFromTheHeader(laptop, email);
    expect(await savedGuesses(laptop, date)).toEqual([wrongGuesses[0]]);
  });
});

test("signing out says so when the device's moves still can't be saved, and signs out only when asked", async ({
  page,
}) => {
  const email = newEmail();
  await signInOnGuesswork(page, email);
  const { wrongGuesses } = await todaysGuesswork(page);
  await page.route("**/play", (route) => route.abort("internetdisconnected"));
  await guess(page, wrongGuesses[0]!);

  await accountMenu(page, email).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();

  await expect(page.getByRole("alert")).toHaveText(/Some progress from this device has not been saved yet\./);
  await page.getByRole("button", { name: "Sign out anyway" }).click();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
});

test("the stats page suggests signing in to keep the streak on every device, until the player signs in", async ({
  page,
}) => {
  await page.goto("/stats");
  await expect(page.getByRole("link", { name: "Sign in to keep your streak on every device" })).toBeVisible();

  await signInFromTheHeader(page, newEmail(), { from: "/stats" });

  await expect(page).toHaveURL("/stats");
  await expect(page.getByRole("link", { name: "Sign in to keep your streak on every device" })).toHaveCount(0);
});
