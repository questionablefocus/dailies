import { expect } from "@playwright/test";

import { test } from "./support/test";

test("someone signed out is told what Friends is and can sign in from it", async ({ page }) => {
  await page.goto("/friends");

  await expect(page.getByRole("main")).toContainText("Follow your friends and see how you compare");
  await expect(page.getByRole("link", { name: "Sign in to use Friends" })).toBeVisible();
});
