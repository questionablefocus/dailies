import { expect } from "@playwright/test";

import { startFriendsAs } from "./support/friends";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

test("a player blocks a follower from the More menu, then unblocks them in Settings", async ({ browser, page }) => {
  const samsPhone = await browser.newPage({ viewport: PHONE });
  const alexsCode = await startFriendsAs(page, "Alex");
  await startFriendsAs(samsPhone, "Sam");
  await samsPhone.getByRole("textbox", { name: "Your friend's code" }).fill(alexsCode);
  await samsPhone.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(samsPhone.getByText("You're following Alex.")).toBeVisible();

  await page.getByRole("link", { name: "Followers" }).click();
  await page.getByLabel("More for Sam").click();
  await expect(page.getByText("Sam won't be able to follow you, and you'll stop following each other.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);
  await page.getByRole("button", { name: "Block Sam" }).click();

  await expect(page.getByText("You blocked Sam. Neither of you can follow the other now.")).toBeVisible();
  await page.goto("/friends/settings");
  await page.getByRole("button", { name: "Unblock Sam" }).click();

  await expect(page.getByText("Sam is unblocked.")).toBeVisible();
  await expect(page.getByText("You haven't blocked anyone.")).toBeVisible();
  await samsPhone.close();
});

test("the More menu keeps a long name without a break inside a 375px phone", async ({ browser, page }) => {
  const longName = "W".repeat(20);
  const theirPhone = await browser.newPage({ viewport: PHONE });
  const alexsCode = await startFriendsAs(page, "Alex");
  await startFriendsAs(theirPhone, longName);
  await theirPhone.getByRole("textbox", { name: "Your friend's code" }).fill(alexsCode);
  await theirPhone.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(theirPhone.getByText("You're following Alex.")).toBeVisible();

  await page.getByRole("link", { name: "Followers" }).click();
  await page.getByLabel(`More for ${longName}`).click();

  await expect(page.getByRole("button", { name: `Block ${longName}` })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);
  await theirPhone.close();
});
