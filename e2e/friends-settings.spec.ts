import { expect } from "@playwright/test";

import { FRIEND_CODE_PATTERN } from "../server/social/friend-codes";
import { startFriendsAs } from "./support/friends";
import { test } from "./support/test";

const PHONE = { width: 375, height: 812 };

test.use({ viewport: PHONE });

test("a player renames themself, gets a new code, then leaves Friends after confirming", async ({ page }) => {
  const firstCode = await startFriendsAs(page, "Sam");
  await page.getByRole("link", { name: "Settings" }).click();

  await page.getByRole("textbox", { name: "The name your friends see" }).fill("Samuel");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Friends see you as Samuel now.")).toBeVisible();

  await page.getByRole("button", { name: "Get a new code" }).click();
  await expect(page.getByText("Your new code is ready. Your old code no longer works.")).toBeVisible();
  await expect(page.getByText(FRIEND_CODE_PATTERN)).not.toHaveText(firstCode);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width);

  await page.getByRole("link", { name: "Leave Friends…" }).click();
  await expect(page.getByText("You can start Friends again a day after leaving.")).toBeVisible();
  await page.getByRole("button", { name: "Leave Friends now" }).click();

  await expect(page.getByText("You've left Friends. You can start again a day from now.")).toBeVisible();
});
