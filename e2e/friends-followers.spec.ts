import { expect } from "@playwright/test";

import { startFriendsAs } from "./support/friends";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

test("a player follows back someone who follows them, then removes them as a follower", async ({ browser, page }) => {
  const samsPhone = await browser.newPage({ viewport: PHONE });
  const alexsCode = await startFriendsAs(page, "Alex");
  await startFriendsAs(samsPhone, "Sam");
  await samsPhone.getByRole("textbox", { name: "Your friend's code" }).fill(alexsCode);
  await samsPhone.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(samsPhone.getByText("You're following Alex.")).toBeVisible();

  await page.getByRole("link", { name: "Followers" }).click();
  await page.getByRole("button", { name: "Follow back Sam" }).click();

  await expect(page.getByText("You're following Sam.")).toBeVisible();
  const sam = page.getByRole("list", { name: "People who follow you" }).getByRole("listitem");
  await expect(sam).toContainText("Following");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);

  await page.getByText("More", { exact: true }).click();
  await page.getByRole("button", { name: "Remove Sam" }).click();

  await expect(page.getByText("Sam can follow you back from their Followers page.")).toBeVisible();
  await expect(page.getByText("Nobody follows you yet.")).toBeVisible();
  await samsPhone.close();
});
