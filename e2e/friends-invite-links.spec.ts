import { expect } from "@playwright/test";

import { startFriendsAs } from "./support/friends";
import { accountMenu, newEmail, signInsWillBeAs } from "./support/signing-in";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

test("someone signed out opens a friend's invite link, signs in, chooses a name and follows them", async ({
  browser,
  page,
}) => {
  const samsPhone = await browser.newPage({ viewport: PHONE });
  const samsCode = await startFriendsAs(samsPhone, "Sam");
  const email = newEmail();
  await signInsWillBeAs(page, email);

  await page.goto(`/friends/add/${samsCode}`);
  await expect(page.getByText("Sign in to follow your friend on Dailies.")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Sign in" }).click();
  await expect(accountMenu(page, email)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/friends/add/${samsCode}$`));
  await page.getByRole("textbox", { name: "Choose the name your friends see" }).fill("Alex");
  await page.getByRole("button", { name: "Follow" }).click();

  await expect(page.getByText("You're following Sam.")).toBeVisible();
  await page.getByRole("link", { name: "Go to Friends" }).click();
  await expect(page.getByRole("link", { name: "Following · 1" })).toBeVisible();
  await samsPhone.close();
});
