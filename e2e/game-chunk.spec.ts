import { expect, type Page } from "@playwright/test";

import { test } from "./support/test";

/** Makes the browser fail to load Wordsmith's game chunk, as after a deploy replaced it, `times` times. */
async function failGameChunk(page: Page, times: number) {
  let failures = 0;
  let intercepted = 0;
  const pattern = /\/assets\/WordsmithGame-[\w-]+\.js$/;
  await page.route(pattern, (route) => {
    intercepted += 1;
    return failures++ < times ? route.fulfill({ status: 404, body: "" }) : route.continue();
  });
  return {
    intercepted: () => intercepted,
    unroute: () => page.unroute(pattern),
  };
}

function countPageLoads(page: Page) {
  const loads = { count: 0 };
  page.on("request", (request) => {
    if (request.resourceType() === "document") loads.count += 1;
  });
  return loads;
}

const currentWord = (page: Page) => page.getByLabel("Current word");

test("a game chunk that fails to load, as after a deploy, reloads the page once and the game works", async ({
  page,
}) => {
  const chunk = await failGameChunk(page, 1);
  const loads = countPageLoads(page);

  await page.goto("/anagram");
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  await page.keyboard.type("a");

  await expect(currentWord(page)).toHaveText("a");
  expect(chunk.intercepted()).toBeGreaterThan(0);
  expect(loads.count).toBe(2);
});

test("a game chunk that keeps failing shows the error page after one reload, without reloading again", async ({
  page,
}) => {
  const chunk = await failGameChunk(page, Number.POSITIVE_INFINITY);
  const loads = countPageLoads(page);

  await page.goto("/anagram");

  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  // Round-trip via the page to make sure no third document load was queued after rendering the error page.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(chunk.intercepted()).toBeGreaterThan(1);
  expect(loads.count).toBe(2);
});

test("after recovering from one missing chunk, a later missing chunk reloads and recovers again", async ({ page }) => {
  const loads = countPageLoads(page);
  const firstDeploy = await failGameChunk(page, 1);

  await page.goto("/anagram");
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  expect(firstDeploy.intercepted()).toBeGreaterThan(0);
  expect(loads.count).toBe(2);

  await firstDeploy.unroute();
  const secondDeploy = await failGameChunk(page, 1);

  await page.goto("/anagram");
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();
  await page.keyboard.type("a");

  await expect(currentWord(page)).toHaveText("a");
  expect(secondDeploy.intercepted()).toBeGreaterThan(0);
  expect(loads.count).toBe(4);
});
