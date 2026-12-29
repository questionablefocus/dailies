import { expect, test } from "@playwright/test";

/** The flag the page sets while it reloads to pick up a game's chunk missing after a deploy. */
const RELOADED_FOR_MISSING_CHUNK = "dailies:reloaded-for-missing-chunk";

test("once a game's code loads, the page forgets it reloaded for a missing chunk, so a later deploy can reload again", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate((flag) => sessionStorage.setItem(flag, "1"), RELOADED_FOR_MISSING_CHUNK);

  await page
    .getByRole("link", { name: /Strikeout/ })
    .first()
    .click();
  await expect(page.getByRole("table", { name: "Grid" })).toBeVisible();

  expect(await page.evaluate((flag) => sessionStorage.getItem(flag), RELOADED_FOR_MISSING_CHUNK)).toBeNull();
});
