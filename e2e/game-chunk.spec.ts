import { expect, type Page } from "@playwright/test";

import { test } from "./support/test";

/** Makes the browser fail to load Wordsmith's game chunk, as it would after a deploy replaced it, `times` times. */
async function failGameChunk(page: Page, times: number) {
  let failures = 0;
  await page.route(/\/assets\/WordsmithGame-[\w-]+\.js$/, (route) =>
    failures++ < times ? route.fulfill({ status: 404, body: "" }) : route.continue(),
  );
}

function countPageLoads(page: Page) {
  const loads = { count: 0 };
  page.on("request", (request) => {
    if (request.resourceType() === "document") loads.count += 1;
  });
  return loads;
}

const currentWord = (page: Page) => page.getByRole("status", { name: "Current word" });

test("a game chunk that fails to load, as after a deploy, reloads the page once and the game works", async ({
  page,
}) => {
  await failGameChunk(page, 1);
  const loads = countPageLoads(page);

  await page.goto("/anagram");
  await expect.poll(() => loads.count).toBe(2);
  await page.waitForLoadState("networkidle");
  await page.keyboard.type("a");

  await expect(currentWord(page)).toHaveText("a");
  expect(loads.count).toBe(2);
});

test("a game chunk that keeps failing shows the error page after one reload, without reloading again", async ({
  page,
}) => {
  await failGameChunk(page, Number.POSITIVE_INFINITY);
  const loads = countPageLoads(page);

  await page.goto("/anagram");

  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await page.waitForTimeout(500);
  expect(loads.count).toBe(2);
});

/** The flag the page sets while it reloads to pick up a game's chunk missing after a deploy. */
const RELOADED_FOR_MISSING_CHUNK = "dailies:reloaded-for-missing-chunk";

test("once a game's code loads, the page forgets it reloaded for a missing chunk, so a later deploy can reload again", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate((flag) => sessionStorage.setItem(flag, "1"), RELOADED_FOR_MISSING_CHUNK);

  await page
    .getByRole("link", { name: /Sum Strike/ })
    .first()
    .click();
  await expect(page.getByRole("table", { name: "Grid" })).toBeVisible();

  expect(await page.evaluate((flag) => sessionStorage.getItem(flag), RELOADED_FOR_MISSING_CHUNK)).toBeNull();
});
