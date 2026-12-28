import { expect, test as base } from "@playwright/test";

import { scoreWord } from "../games/anagram/scoring";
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

test("words found while saving fails are kept in the browser and saved once the server is reachable", async ({
  page,
  today,
  isMobile,
}) => {
  const word = shortestWord(today.definition);
  await page.route(SAVES, (route) => route.abort("internetdisconnected"));
  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expectFoundWords(page, isMobile, [word]);

  const saved = progressSaved(page, today.date);
  await page.unroute(SAVES);
  await saved;
  expect(await savedFoundWords(page, today.date)).toEqual([word]);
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

test("words left unsaved on an earlier day are saved the next time the game is opened", async ({ page, today }) => {
  const yesterday = addDays(today.date, -1);
  const yesterdaysPuzzle = await page.request.get(`/api/v1/games/anagram/puzzles/${yesterday}`);
  test.skip(!yesterdaysPuzzle.ok(), "Needs a published puzzle for yesterday");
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

/** A time zone where the date isn't the date in UTC right now (UTC+14 from 10:00 UTC, otherwise UTC−12). */
function timeZoneOnAnotherDate(): string {
  return new Date().getUTCHours() >= 10 ? "Pacific/Kiritimati" : "Etc/GMT+12";
}

base.describe("a first visit, before the server knows the player's time zone", () => {
  const timeZone = timeZoneOnAnotherDate();
  base.use({ timezoneId: timeZone });

  base("shows and saves today's puzzle for the player's own date, not the date in UTC", async ({ page }) => {
    const localDate = calendarDateIn(timeZone, new Date())!;
    expect(localDate).not.toBe(toCalendarDate(new Date()));

    await openWordsmith(page);

    await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(localDate)}`);
    const { definition } = await wordsmithPuzzle(page, localDate);
    const saved = progressSaved(page, localDate);
    await enterWord(page, shortestWord(definition));
    await saved;
  });
});
