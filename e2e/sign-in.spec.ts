import { expect } from "@playwright/test";

import { accountMenu, newEmail, signInFromTheHeader, signInsWillBeAs, signOut } from "./support/signing-in";
import { test } from "./support/test";

test("a player signs in from the header and comes back to the page they were on", async ({ page }) => {
  const email = newEmail();
  await signInsWillBeAs(page, email);
  await page.goto("/stats");

  await page.getByRole("link", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL("/stats");
  await expect(accountMenu(page, email)).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
});

test("a signed-in player signs out of Dailies and is back on the home page", async ({ page }) => {
  const email = newEmail();
  await signInFromTheHeader(page, email, { from: "/anagram" });

  await signOut(page, email);

  await expect(page).toHaveURL("/");
});

test("a signed-in player signs out of all apps and comes back to Dailies signed out", async ({ page }) => {
  const email = newEmail();
  await signInFromTheHeader(page, email);

  await signOut(page, email, "Sign out of all apps");

  await expect(page).toHaveURL("/");
});
