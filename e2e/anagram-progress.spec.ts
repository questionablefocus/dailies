import { expect } from "@playwright/test";

import { scoreWord } from "../games/anagram/scoring";
import { earliestFirstPuzzleDate } from "../games/catalog";
import { addDays, calendarDateIn, toCalendarDate } from "../server/shared/calendar-date";
import {
  progressSaved,
  shortDate,
  timeZoneCookie,
  timeZoneOnAnotherDate,
  todaysDate,
  UNTIL_SAVED,
} from "./support/daily-puzzle";
import {
  enterWord,
  expectFoundWords,
  feedback,
  openWordsmith,
  progress,
  savedFoundWords,
  shortestWord,
  shortWords,
  test,
  wordsmithPuzzle,
  wordsThatCountForTheStreak,
} from "./support/wordsmith";

const SAVES = "**/play";

test("found words are saved: after a reload they are still found", async ({ page, today, isMobile }) => {
  const word = shortestWord(today.definition);
  const saved = progressSaved(page, today.date);

  await enterWord(page, word);
  await saved;
  await page.reload();
  await page.waitForLoadState("networkidle");

  await expect(progress(page)).toContainText(`Score ${scoreWord(word)}`);
  await expectFoundWords(page, isMobile, [word]);
});

test("words found while offline are saved once the browser is back online", async ({
  page,
  context,
  today,
  isMobile,
}) => {
  const word = shortestWord(today.definition);
  await context.setOffline(true);
  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);
  await expectFoundWords(page, isMobile, [word]);

  const saved = progressSaved(page, today.date);
  await context.setOffline(false);
  await saved;
  expect(await savedFoundWords(page, today.date)).toEqual([word]);
});

test("words the server couldn't take are kept in the browser and saved on the next visit", async ({
  page,
  context,
  today,
  isMobile,
}) => {
  const word = shortestWord(today.definition);
  await page.route(SAVES, (route) => route.fulfill({ status: 503 }));
  const failedSave = page.waitForResponse((response) => response.url().endsWith("/play"));
  await enterWord(page, word);
  await failedSave;
  await page.close();

  const nextVisit = await context.newPage();
  const saved = progressSaved(nextVisit, today.date);
  await openWordsmith(nextVisit);
  await saved;

  await expectFoundWords(nextVisit, isMobile, [word]);
  expect(await savedFoundWords(nextVisit, today.date)).toEqual([word]);
});

test("words found while the server says to slow down are kept, and saved together once it's ready", async ({
  page,
  isMobile,
}) => {
  await page.clock.install();
  await openWordsmith(page);
  const today = await wordsmithPuzzle(page, await todaysDate(page, "anagram"));
  const [firstWord, secondWord] = shortWords(today.definition);
  const saveRequests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/play")) saveRequests.push(request.url());
  });
  await page.route(SAVES, (route) =>
    route.fulfill({ status: 429, headers: { "Retry-After": "10" }, json: { error: "rate_limited" } }),
  );
  const refusedSave = page.waitForResponse((response) => response.url().endsWith("/play"));
  await enterWord(page, firstWord!);
  await refusedSave;
  await page.unroute(SAVES);
  // Time stands still from here, so the second word is found well inside the wait however fast the test runs.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);

  await enterWord(page, secondWord!);
  await expect(feedback(page)).toContainText(`+${scoreWord(secondWord!)}`);
  expect(saveRequests).toHaveLength(1);
  const saved = progressSaved(page, today.date);
  await page.clock.runFor(10_000);
  await saved;

  expect(saveRequests).toHaveLength(2);
  expect(await savedFoundWords(page, today.date)).toEqual([firstWord, secondWord]);
  await expectFoundWords(page, isMobile, [firstWord!, secondWord!]);
});

test("progress is still saved when the browser's storage is full", async ({ page, today, isMobile }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
  });
  await openWordsmith(page);
  const word = shortestWord(today.definition);

  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);

  await expect.poll(() => savedFoundWords(page, today.date), UNTIL_SAVED).toEqual([word]);
  await expectFoundWords(page, isMobile, [word]);
});

test("words found in two tabs are merged, not lost", async ({ page, context, today, isMobile }) => {
  const [firstWord, secondWord] = shortWords(today.definition);
  const otherTab = await context.newPage();
  await openWordsmith(otherTab);

  const savedInFirstTab = progressSaved(page, today.date);
  await enterWord(page, firstWord!);
  await savedInFirstTab;
  const savedInOtherTab = progressSaved(otherTab, today.date);
  await enterWord(otherTab, secondWord!);
  await savedInOtherTab;

  await expectFoundWords(otherTab, isMobile, [firstWord!, secondWord!]);
  expect(await savedFoundWords(page, today.date)).toEqual([firstWord, secondWord]);
});

test("words found in two tabs while offline are merged, not overwritten", async ({
  page,
  context,
  today,
  isMobile,
}) => {
  const [firstWord, secondWord] = shortWords(today.definition);
  const otherTab = await context.newPage();
  await openWordsmith(otherTab);
  await context.setOffline(true);

  await enterWord(page, firstWord!);
  await expect(feedback(page)).toContainText(`+${scoreWord(firstWord!)}`);
  await enterWord(otherTab, secondWord!);
  await expect(feedback(otherTab)).toContainText(`+${scoreWord(secondWord!)}`);
  await expectFoundWords(otherTab, isMobile, [firstWord!, secondWord!]);

  await context.setOffline(false);

  // Both tabs send this browser's unsent progress; whichever goes first saves both words.
  await expect
    .poll(async () => (await savedFoundWords(page, today.date))?.toSorted())
    .toEqual([firstWord, secondWord].toSorted());
});

test("words left unsaved on an earlier day are saved the next time the game is opened", async ({ page, today }) => {
  const yesterday = addDays(today.date, -1);
  test.skip(yesterday < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  const { definition } = await wordsmithPuzzle(page, yesterday);
  const word = shortestWord(definition);

  await page.route(SAVES, (route) => route.fulfill({ status: 503 }));
  await openWordsmith(page, `/anagram/${yesterday}`);
  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);

  await page.unroute(SAVES);
  const saved = progressSaved(page, yesterday);
  await openWordsmith(page);
  await saved;
  expect(await savedFoundWords(page, yesterday)).toEqual([word]);
});

test("words found offline before midnight are saved with their own date, and still count on the day", async ({
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  // The day ending soonest anywhere on Earth: both it and the next day are "today" somewhere right now.
  const day = toCalendarDate(new Date(Date.now() - 12 * 3_600_000));
  const nextDay = addDays(day, 1);
  test.skip(day < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  // `day` stops being today anywhere at 12:00 UTC the next day, and the server checks with its real clock.
  const msUntilTheDayEndsEverywhere = Date.parse(`${nextDay}T12:00:00Z`) - Date.now();
  test.skip(msUntilTheDayEndsEverywhere < 2 * 60_000, "Too close to the end of the day everywhere");
  const context = await browser.newContext({ baseURL, extraHTTPHeaders, timezoneId: "UTC" });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(`${day}T23:58:00Z`) });
  const { definition } = await wordsmithPuzzle(page, day);
  const beforeMidnight = wordsThatCountForTheStreak(definition);
  const afterMidnight = shortWords(definition).find((word) => !beforeMidnight.includes(word))!;
  const savedLocalDates: string[] = [];
  context.on("response", (response) => {
    const request = response.request();
    if (request.method() === "PUT" && request.url().endsWith(`/${day}/play`) && response.ok()) {
      savedLocalDates.push(request.postDataJSON().localDate);
    }
  });

  await openWordsmith(page, `/anagram/${day}`);
  await context.setOffline(true);
  for (const word of beforeMidnight) {
    // oxlint-disable-next-line no-await-in-loop -- words are found one after another
    await enterWord(page, word);
  }
  await expect(feedback(page)).toContainText(`+${scoreWord(beforeMidnight.at(-1)!)}`);
  await page.clock.setSystemTime(new Date(`${nextDay}T00:02:00Z`));
  await enterWord(page, afterMidnight);
  await expect(feedback(page)).toContainText(`+${scoreWord(afterMidnight)}`);
  await page.close();

  await context.setOffline(false);
  await openWordsmith(await context.newPage(), `/anagram/${day}`);

  await expect.poll(() => savedLocalDates).toEqual([day, nextDay]);
  const { play } = await (await context.request.get(`/api/v1/games/anagram/puzzles/${day}`)).json();
  expect(play).toMatchObject({ onTheDay: true, progress: { foundWords: [...beforeMidnight, afterMidnight] } });
  await context.close();
});

test("a tab left open overnight shows the new day's puzzle when the player comes back to it", async ({
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  const timeZone = "Etc/GMT+12";
  const day = calendarDateIn(timeZone, new Date())!;
  const nextDay = addDays(day, 1);
  test.skip(day < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  const context = await browser.newContext({ baseURL, extraHTTPHeaders, timezoneId: timeZone });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(`${day}T23:58:00-12:00`) });
  await openWordsmith(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(day)}`);

  // The server's clock is the real one, so move the player a day ahead (UTC+12) for the night to pass there too.
  await context.addCookies([{ ...timeZoneCookie(baseURL!), value: "Etc/GMT-12" }]);
  await page.clock.setSystemTime(new Date(`${nextDay}T00:02:00-12:00`));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));

  await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(nextDay)}`);
  await context.close();
});

test.describe("a first visit, before the browser has reported its time zone", () => {
  // The tests' server places every visitor in UTC (playwright.config.ts), so these time zones are on another day.
  test("shows and saves today's puzzle for the browser's own date, not the server's guess from the visitor's location", async ({
    browser,
    baseURL,
    extraHTTPHeaders,
  }) => {
    const { timeZone, localDate } = timeZoneOnAnotherDate();
    const page = await (await browser.newContext({ baseURL, extraHTTPHeaders, timezoneId: timeZone })).newPage();

    await openWordsmith(page);

    await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(localDate)}`);
    const { definition } = await wordsmithPuzzle(page, localDate);
    const saved = progressSaved(page, localDate);
    await enterWord(page, shortestWord(definition));
    await saved;
    await page.context().close();
  });

  test("a server error while loading the player's own date reaches the site's error page", async ({
    browser,
    baseURL,
    extraHTTPHeaders,
  }) => {
    const { timeZone } = timeZoneOnAnotherDate();
    const page = await (await browser.newContext({ baseURL, extraHTTPHeaders, timezoneId: timeZone })).newPage();
    await page.route("**/anagram.data*", (route) => route.fulfill({ status: 500, body: "Server error" }));

    await openWordsmith(page);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Error");
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
    await page.context().close();
  });

  test("if loading the player's own date fails, offers to try again", async ({
    browser,
    baseURL,
    extraHTTPHeaders,
  }) => {
    const { timeZone, localDate } = timeZoneOnAnotherDate();
    const page = await (await browser.newContext({ baseURL, extraHTTPHeaders, timezoneId: timeZone })).newPage();
    const PAGE_DATA = "**/anagram.data*";
    await page.route(PAGE_DATA, (route) => route.abort("internetdisconnected"));

    await openWordsmith(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Couldn't load the puzzle");

    await page.unroute(PAGE_DATA);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(localDate)}`);
    await page.context().close();
  });
});
