import { type BrowserContext, expect } from "@playwright/test";

import { scoreWord } from "../games/anagram/scoring";
import { earliestFirstPuzzleDate } from "../games/catalog";
import { addDays } from "../server/shared/calendar-date";
import { PLAYER_COOKIE, progressSaved, todaysDate } from "./support/daily-puzzle";
import { test as base } from "./support/test";
import {
  enterWord,
  expectFoundWords,
  openWordsmith,
  progress,
  savedFoundWords,
  shortestWord,
  test,
  wordsmithPuzzle,
} from "./support/wordsmith";

const playerCookie = async (context: BrowserContext) =>
  (await context.cookies()).find((cookie) => cookie.name === PLAYER_COOKIE);

test("a first-time visitor keeps the identity from their first visit, and finds their progress after a reload", async ({
  page,
  context,
  today,
  isMobile,
}) => {
  const firstVisitCookie = await playerCookie(context);
  expect(firstVisitCookie).toMatchObject({ httpOnly: true, secure: true, path: "/" });

  const word = shortestWord(today.definition);
  const saved = progressSaved(page, today.date);
  await enterWord(page, word);
  await saved;
  expect((await playerCookie(context))?.value).toBe(firstVisitCookie?.value);

  // No unsent progress left in the browser: the progress shown after the reload comes from the server, for this player.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage).filter((each) => each.startsWith("dailies:unsent-progress"))) {
      localStorage.removeItem(key);
    }
  });
  await page.reload();
  await page.waitForLoadState("networkidle");

  await expect(progress(page)).toContainText(`Score ${scoreWord(word)}`);
  await expectFoundWords(page, isMobile, [word]);
});

base(
  "a new visitor's progress from two tabs that come back online together belongs to one player",
  async ({ context }) => {
    const todaysTab = await context.newPage();
    await openWordsmith(todaysTab);
    const today = await todaysDate(todaysTab, "anagram");
    const yesterday = addDays(today, -1);
    base.skip(yesterday < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
    const yesterdaysTab = await context.newPage();
    await openWordsmith(yesterdaysTab, `/anagram/${yesterday}`);
    const todaysWord = shortestWord((await wordsmithPuzzle(todaysTab, today)).definition);
    const yesterdaysWord = shortestWord((await wordsmithPuzzle(todaysTab, yesterday)).definition);

    await context.setOffline(true);
    await enterWord(todaysTab, todaysWord);
    await enterWord(yesterdaysTab, yesterdaysWord);
    const bothSaved = Promise.all([progressSaved(todaysTab, today), progressSaved(yesterdaysTab, yesterday)]);
    await context.setOffline(false);
    await bothSaved;

    expect(await savedFoundWords(todaysTab, today)).toEqual([todaysWord]);
    expect(await savedFoundWords(todaysTab, yesterday)).toEqual([yesterdaysWord]);
  },
);
