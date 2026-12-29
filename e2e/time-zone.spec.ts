import { expect, test } from "@playwright/test";

import { timeZoneCookie } from "./support/daily-puzzle";

test("every page keeps the browser's time zone in the __Host- cookie and clears the old, unprefixed one", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ ...timeZoneCookie(baseURL!), name: "dailies_tz", value: "Europe/London" }]);

  await page.goto("/");

  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === "dailies_tz")).toBeUndefined();
  expect(cookies.find((cookie) => cookie.name === "__Host-dailies_tz")).toMatchObject({
    value: encodeURIComponent(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)),
    secure: true,
    path: "/",
  });
});
