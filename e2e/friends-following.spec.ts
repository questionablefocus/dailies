import { expect } from "@playwright/test";

import { startFriendsAs } from "./support/friends";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

test("one player follows another by their code, sees them in Following and unfollows them", async ({
  browser,
  page,
}) => {
  const samsPhone = await browser.newPage({ viewport: PHONE });
  const samsCode = await startFriendsAs(samsPhone, "Sam");
  await startFriendsAs(page, "Alex");

  await page.getByRole("textbox", { name: "Your friend's code" }).fill(samsCode.toLowerCase());
  await page.getByRole("button", { name: "Follow", exact: true }).click();

  await expect(page.getByText("You're following Sam.")).toBeVisible();
  await page.getByRole("link", { name: "Following · 1" }).click();

  const people = page.getByRole("list", { name: "People you follow" });
  await expect(people.getByRole("listitem")).toHaveCount(1);
  await expect(people.getByRole("listitem")).toContainText("Sam");
  const unfollow = page.getByRole("button", { name: "Unfollow Sam" });
  expect((await unfollow.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);

  await unfollow.click();

  await expect(page.getByText("You no longer follow Sam.")).toBeVisible();
  await expect(page.getByText("You don't follow anyone yet.")).toBeVisible();
  await samsPhone.close();
});
