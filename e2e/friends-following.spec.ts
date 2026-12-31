import { expect, type Page } from "@playwright/test";

import { FRIEND_CODE_PATTERN } from "../server/social/friend-codes";
import { newEmail, signInFromTheHeader } from "./support/signing-in";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

/** Signs in on `page` as a new account and starts Friends as `name`, returning their friend code. */
async function startFriendsAs(page: Page, name: string): Promise<string> {
  await signInFromTheHeader(page, newEmail(), { from: "/friends" });
  await page.getByRole("textbox", { name: "Choose the name your friends see" }).fill(name);
  await page.getByRole("button", { name: "Get my friend code" }).click();
  const yourCode = page.getByRole("region", { name: "Your friend code" });
  return (await yourCode.getByText(FRIEND_CODE_PATTERN).textContent()) ?? "";
}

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

  await page.getByRole("button", { name: "Remove Sam" }).click();

  await expect(page.getByText("Sam can follow you again with your code.")).toBeVisible();
  await expect(page.getByText("Nobody follows you yet.")).toBeVisible();
  await samsPhone.close();
});
