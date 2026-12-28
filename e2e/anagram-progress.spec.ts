import { expect } from "@playwright/test";

import { scoreWord } from "../games/anagram/scoring";
import { earliestFirstPuzzleDate } from "../games/catalog";
import { addDays, calendarDateIn, toCalendarDate } from "../server/shared/calendar-date";
import {
  enterWord,
  expectFoundWords,
  feedback,
  openWordsmith,
  progress,
  progressSaved,
  savedFoundWords,
  shortDate,
  shortestWord,
  shortWords,
  test,
  wordsmithPuzzle,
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

  const saved = progressSaved(otherTab, today.date);
  await context.setOffline(false);
  await saved;
  expect((await savedFoundWords(page, today.date))?.toSorted()).toEqual([firstWord, secondWord].toSorted());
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

/** A time zone where the date isn't the date in UTC right now: UTC+14 from 10:00 UTC, otherwise UTC−12. */
function timeZoneOnAnotherDate(): { timeZone: string; localDate: string } {
  const timeZone = new Date().getUTCHours() >= 10 ? "Pacific/Kiritimati" : "Etc/GMT+12";
  const localDate = calendarDateIn(timeZone, new Date())!;
  expect(localDate).not.toBe(toCalendarDate(new Date()));
  test.skip(localDate < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  return { timeZone, localDate };
}

test.describe("a first visit, before the server knows the player's time zone", () => {
  test("shows and saves today's puzzle for the player's own date, not the date in UTC", async ({
    browser,
    baseURL,
  }) => {
    const { timeZone, localDate } = timeZoneOnAnotherDate();
    const page = await (await browser.newContext({ baseURL, timezoneId: timeZone })).newPage();

    await openWordsmith(page);

    await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(localDate)}`);
    const { definition } = await wordsmithPuzzle(page, localDate);
    const saved = progressSaved(page, localDate);
    await enterWord(page, shortestWord(definition));
    await saved;
    await page.context().close();
  });

  test("if loading the player's own date fails, offers to try again", async ({ browser, baseURL }) => {
    const { timeZone, localDate } = timeZoneOnAnotherDate();
    const page = await (await browser.newContext({ baseURL, timezoneId: timeZone })).newPage();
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
