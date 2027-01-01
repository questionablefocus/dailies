import { expect, type Locator } from "@playwright/test";

import { RATE_LIMITS } from "../server/api/rate-limit-settings";
import { FRIEND_CODE_PATTERN } from "../server/social/friend-codes";
import { copiedText, copyInsteadOfSharing } from "./support/share";
import { newEmail, signInFromTheHeader } from "./support/signing-in";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

async function heightOf(control: Locator): Promise<number> {
  return (await control.boundingBox())?.height ?? 0;
}

test("a signed-in player chooses their name, gets a friend code and copies it, on a 375px phone", async ({ page }) => {
  await copyInsteadOfSharing(page);
  const email = newEmail();
  await signInFromTheHeader(page, email, { from: "/friends" });
  const nameBox = page.getByRole("textbox", { name: "Choose the name your friends see" });
  const getCode = page.getByRole("button", { name: "Get my friend code" });

  await expect(nameBox).toHaveValue("");
  await expect(page.getByRole("main")).not.toContainText(email);
  expect(await heightOf(nameBox)).toBeGreaterThanOrEqual(44);
  expect(await heightOf(getCode)).toBeGreaterThanOrEqual(44);

  await nameBox.fill(email);
  await getCode.click();

  await expect(page.getByRole("alert")).toHaveText("A name can't have an @, so it's never an email address.");

  await nameBox.fill("Sam");
  await getCode.click();

  const yourCode = page.getByRole("region", { name: "Your friend code" });
  await expect(yourCode.getByText(FRIEND_CODE_PATTERN)).toBeVisible();
  const code = (await yourCode.getByText(FRIEND_CODE_PATTERN).textContent()) ?? "";

  const copy = page.getByRole("button", { name: "Copy" });
  expect(await heightOf(copy)).toBeGreaterThanOrEqual(44);
  await copy.click();

  await expect(page.getByText("Copied")).toBeVisible();
  expect(await copiedText(page)).toBe(code);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);

  await page.reload();

  await expect(yourCode).toContainText(code);
});

test("a player who has used up their Friends page loads still sees the code they start with", async ({ page }) => {
  await signInFromTheHeader(page, newEmail(), { from: "/friends" });
  for (let load = 1; load <= 2 * RATE_LIMITS.FRIENDS_READS_PER_ACCOUNT.limit + 1; load++) {
    // oxlint-disable-next-line no-await-in-loop -- page loads one after another, until the limit refuses one
    if ((await page.request.get("/friends")).status() === 429) break;
  }

  await page.getByRole("textbox", { name: "Choose the name your friends see" }).fill("Sam");
  await page.getByRole("button", { name: "Get my friend code" }).click();

  await expect(page.getByRole("region", { name: "Your friend code" }).getByText(FRIEND_CODE_PATTERN)).toBeVisible();
  await expect(page.getByText("Too many requests")).toHaveCount(0);
});

test("a player making changes too fast is told so inside Friends, with a way back", async ({ page }) => {
  await signInFromTheHeader(page, newEmail(), { from: "/friends" });
  const nameBox = page.getByRole("textbox", { name: "Choose the name your friends see" });
  const tooMany = page.getByRole("alert").filter({ hasText: "Too many changes. Try again in a minute." });

  for (let attempt = 1; attempt <= 2 * RATE_LIMITS.FRIENDS_CHANGES_PER_ACCOUNT.limit + 1; attempt++) {
    // oxlint-disable-next-line no-await-in-loop -- each refused name is a change, one after another
    await nameBox.fill("@");
    // oxlint-disable-next-line no-await-in-loop -- as above
    const [response] = await Promise.all([
      page.waitForResponse((sent) => sent.request().method() === "POST"),
      page.getByRole("button", { name: "Get my friend code" }).click(),
    ]);
    if (response.status() === 429) break;
    // oxlint-disable-next-line no-await-in-loop -- as above
    await expect(page.getByRole("button", { name: "Get my friend code" })).toBeEnabled();
  }

  await expect(tooMany).toBeVisible();
  await expect(page.getByRole("heading", { name: "Friends" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Stats" })).toBeVisible();
  await page.getByRole("link", { name: "Back to Friends" }).click();
  await expect(nameBox).toBeVisible();
});

test("someone signed out is told what Friends is and can sign in from it", async ({ page }) => {
  await page.goto("/friends");

  await expect(page.getByRole("main")).toContainText("Follow your friends and see how you compare");
  await expect(page.getByRole("link", { name: "Sign in to use Friends" })).toBeVisible();
});
