import { type Browser, expect, type Page } from "@playwright/test";

import { progressSaved, UNTIL_SAVED } from "./support/daily-puzzle";
import { guess, openGuesswork, savedGuesses, todaysGuesswork } from "./support/guesswork";
import { howToPlaySeen } from "./support/how-to-play";
import { accountMenu, newEmail, signInFromTheHeader } from "./support/signing-in";
import { test } from "./support/test";

/** Another device: a browser context of its own, with no cookies or storage from this one. */
async function anotherDevice(browser: Browser, baseURL: string, extraHTTPHeaders: Record<string, string>) {
  const context = await browser.newContext({ baseURL, extraHTTPHeaders, storageState: howToPlaySeen(baseURL) });
  return context.newPage();
}

function guessworkCard(page: Page) {
  return page.getByRole("link", { name: /^Guesswork / });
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
  await signInFromTheHeader(page, email, { from: "/word-guess" });
  await openGuesswork(page);
  const { wrongGuesses, date } = await todaysGuesswork(page);
  await guess(page, wrongGuesses[0]!);
  await expect.poll(() => savedGuesses(page, date), UNTIL_SAVED).toEqual([wrongGuesses[0]]);
  const laptop = await anotherDevice(browser, baseURL!, extraHTTPHeaders!);

  await signInFromTheHeader(laptop, email, { from: "/word-guess" });

  await expect(
    laptop.getByRole("group", { name: "Guess 1", exact: true }).getByRole("img").first(),
  ).toHaveAccessibleName(new RegExp(`^${wrongGuesses[0]![0]!.toUpperCase()}, `));
  await laptop.context().close();
});

test("signing out first sends the moves the device hasn't saved yet, to the account", async ({
  page,
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  const email = newEmail();
  await signInFromTheHeader(page, email, { from: "/word-guess" });
  await openGuesswork(page);
  const { wrongGuesses, date } = await todaysGuesswork(page);
  await guess(page, wrongGuesses[0]!);

  await accountMenu(page, email).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  expect(await savedGuesses(page, date)).toBeUndefined();
  const laptop = await anotherDevice(browser, baseURL!, extraHTTPHeaders!);
  await signInFromTheHeader(laptop, email);
  expect(await savedGuesses(laptop, date)).toEqual([wrongGuesses[0]]);
  await laptop.context().close();
});

test("signing out says so when the device's moves still can't be saved, and signs out only when asked", async ({
  page,
}) => {
  const email = newEmail();
  await signInFromTheHeader(page, email, { from: "/word-guess" });
  await openGuesswork(page);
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
