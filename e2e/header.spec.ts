import { expect, type Locator } from "@playwright/test";

import { openGuesswork } from "./support/guesswork";
import { test } from "./support/test";

const fontSize = (control: Locator) => control.evaluate((element) => getComputedStyle(element).fontSize);

test("the header's Stats icon is named by a tooltip that keyboard focus shows and Escape hides", async ({ page }) => {
  await page.goto("/");
  const stats = page.getByRole("link", { name: "Stats" });
  const tooltip = page.getByRole("tooltip", { name: "Stats" });
  await expect(stats.locator("svg")).toBeVisible();
  await expect(tooltip).toBeHidden();

  await page.getByRole("link", { name: "Dailies" }).focus();
  await page.keyboard.press("Tab");

  await expect(stats).toBeFocused();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toBeInViewport({ ratio: 1 });

  await page.keyboard.press("Escape");

  await expect(tooltip).toBeHidden();
  await expect(stats).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/stats");
});

test("the signed-out header's controls share one text size and are at least 44px high", async ({ page }) => {
  await page.goto("/");
  const stats = page.getByRole("link", { name: "Stats" });
  const signIn = page.getByRole("link", { name: "Sign in", exact: true });

  expect(await fontSize(signIn)).toBe(await fontSize(stats));
  for (const control of [stats, signIn]) {
    // oxlint-disable-next-line no-await-in-loop -- one control after another
    expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});

test("Guesswork's Backspace key shows its name in a tooltip on keyboard focus", async ({ page }) => {
  await openGuesswork(page);
  const backspace = page.getByRole("button", { name: "Delete letter" });

  await page.getByRole("button", { name: "M", exact: true }).focus();
  await page.keyboard.press("Tab");

  await expect(backspace).toBeFocused();
  await expect(page.getByRole("tooltip", { name: "Delete letter" })).toBeVisible();
});

test("tapping Guesswork's Backspace key never shows its tooltip", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await openGuesswork(page);

  await page.getByRole("button", { name: "Delete letter" }).tap();
  // Longer than a mouse has to rest on a key before its tooltip shows.
  await page.waitForTimeout(1000);

  await expect(page.getByRole("tooltip", { name: "Delete letter" })).toBeHidden();
});
