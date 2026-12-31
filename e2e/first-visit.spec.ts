import { type BrowserContext, expect } from "@playwright/test";

import { scoreWord } from "../games/anagram/scoring";
import { earliestFirstPuzzleDate } from "../games/catalog";
import { addDays } from "../server/shared/calendar-date";
import { flushProgressSave, PLAYER_COOKIE, progressSaved, todaysDate } from "./support/daily-puzzle";
import { howToPlaySeen } from "./support/how-to-play";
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

test("a first-time visitor keeps their identity and sees their saved progress in a fresh browser with only that cookie", async ({
  page,
  context,
  browser,
  baseURL,
  extraHTTPHeaders,
  today,
  isMobile,
}) => {
  const firstVisitCookie = await playerCookie(context);
  expect(firstVisitCookie).toMatchObject({ httpOnly: true, secure: true, path: "/" });

  const word = shortestWord(today.definition);
  await enterWord(page, word);
  await flushProgressSave(page, today.date);
  expect((await playerCookie(context))?.value).toBe(firstVisitCookie?.value);

  // Open a brand-new context with no localStorage from the first tab and ONLY the first-visit player cookie:
  // the progress shown must come from the server for that identity.
  const freshContext = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    storageState: howToPlaySeen(baseURL!),
  });
  try {
    await freshContext.addCookies([firstVisitCookie!]);
    const freshPage = await freshContext.newPage();
    await openWordsmith(freshPage);

    await expect(progress(freshPage)).toContainText(`Score ${scoreWord(word)}`);
    await expectFoundWords(freshPage, isMobile, [word]);
  } finally {
    await freshContext.close();
  }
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
