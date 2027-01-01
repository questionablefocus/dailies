import { expect, type Locator } from "@playwright/test";

import { openGuesswork, row } from "./support/guesswork";
import { test } from "./support/test";

/** Clicks 2px above a control's bottom edge, the part of the row above Backspace a tooltip there would cover. */
async function clickNearTheBottomOf(control: Locator) {
  const box = await control.boundingBox();
  if (!box) throw new Error("The control isn't on screen");
  await control.page().mouse.click(box.x + box.width / 2, box.y + box.height - 2);
}

const fontSize = (control: Locator) => control.evaluate((element) => getComputedStyle(element).fontSize);

test("the header's Stats icon is named by a tooltip that keyboard focus shows and Escape hides", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => "__reactRouterDataRouter" in window);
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

test("the header's Friends icon, beside Stats, is named by its tooltip and opens Friends", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => "__reactRouterDataRouter" in window);
  const friends = page.getByRole("link", { name: "Friends" });
  const tooltip = page.getByRole("tooltip", { name: "Friends" });

  await page.getByRole("link", { name: "Stats" }).focus();
  await page.keyboard.press("Tab");

  await expect(friends).toBeFocused();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toBeInViewport({ ratio: 1 });

  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/friends");
});

test("the signed-out header's controls share one text size and are at least 44px high", async ({ page }) => {
  await page.goto("/");
  const stats = page.getByRole("link", { name: "Stats" });
  const friends = page.getByRole("link", { name: "Friends" });
  const signIn = page.getByRole("link", { name: "Sign in", exact: true });

  expect(await fontSize(signIn)).toBe(await fontSize(stats));
  expect(await fontSize(friends)).toBe(await fontSize(stats));
  for (const control of [stats, friends, signIn]) {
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

test("with Backspace's tooltip showing, clicking the keys around it types them and clicking the tooltip deletes nothing", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a mouse only");
  await openGuesswork(page);
  const tiles = row(page, 1).getByRole("img");
  const tooltip = page.getByRole("tooltip", { name: "Delete letter" });
  await page.keyboard.type("ab");

  await page.getByRole("button", { name: "Delete letter" }).hover();
  await expect(tooltip).toBeVisible();
  await tooltip.click();
  await clickNearTheBottomOf(page.getByRole("button", { name: "L", exact: true }));
  await clickNearTheBottomOf(page.getByRole("button", { name: "K", exact: true }));

  await expect(tiles.nth(1)).toHaveAccessibleName("B");
  await expect(tiles.nth(2)).toHaveAccessibleName("L");
  await expect(tiles.nth(3)).toHaveAccessibleName("K");
});

test("closing How to play gives focus back to its button without bringing up the tooltip", async ({ page }) => {
  await openGuesswork(page);
  const help = page.getByRole("button", { name: "How to play" });

  await help.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "How to play Guesswork" })).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(help).toBeFocused();
  await expect(page.getByRole("tooltip", { name: "How to play" })).toBeHidden();
});
