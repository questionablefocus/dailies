import { expect, test } from "@playwright/test";

import { TIME_ZONE_COOKIE } from "../server/players/local-date";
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
  expect(cookies.find((cookie) => cookie.name === TIME_ZONE_COOKIE)).toMatchObject({
    value: encodeURIComponent(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)),
    secure: true,
    path: "/",
  });
});
