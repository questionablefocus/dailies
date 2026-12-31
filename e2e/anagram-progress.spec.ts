import { expect, type Page, type Route } from "@playwright/test";

import { scoreWord } from "../games/anagram/scoring";
import { earliestFirstPuzzleDate, type GameSlug } from "../games/catalog";
import { addDays } from "../server/shared/calendar-date";
import {
  adjacentLiveDays,
  advanceOvernight,
  countSaves,
  flushProgressSave,
  hidePage,
  progressSaved,
  shortDate,
  timeZoneOnAnotherDate,
  todaysDate,
} from "./support/daily-puzzle";
import { howToPlaySeen } from "./support/how-to-play";
import { test as base } from "./support/test";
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

/** Intercepts React Router's `.data` revalidation requests for `game`, tracking how many were actually intercepted. */
async function interceptPuzzleReload(page: Page, game: GameSlug, handler: (route: Route) => Promise<void>) {
  let count = 0;
  const pattern = `**/${game}.data*`;
  await page.route(pattern, async (route) => {
    count += 1;
    await handler(route);
  });
  return {
    intercepted: () => count,
    unroute: () => page.unroute(pattern),
  };
}

test("found words are saved: after a reload they are still found", async ({ page, today, isMobile }) => {
  const word = shortestWord(today.definition);

  await enterWord(page, word);
  await flushProgressSave(page, today.date);
  await page.reload();
  await expect(page.getByRole("button", { name: "Enter" })).toBeEnabled();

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
  await hidePage(page);
  await failedSave;
  await page.close();

  const nextVisit = await context.newPage();
  const saved = progressSaved(nextVisit, today.date);
  await openWordsmith(nextVisit);
  await saved;

  await expectFoundWords(nextVisit, isMobile, [word]);
  expect(await savedFoundWords(nextVisit, today.date)).toEqual([word]);
});

base(
  "words found while the server says to slow down are kept, and saved together once it's ready",
  async ({ page, isMobile }) => {
    await page.clock.install();
    await openWordsmith(page);
    const today = await wordsmithPuzzle(page, await todaysDate(page, "anagram"));
    const [firstWord, secondWord] = shortWords(today.definition);
    const saves = countSaves(page);
    await page.route(SAVES, (route) =>
      route.fulfill({ status: 429, headers: { "Retry-After": "10" }, json: { error: "rate_limited" } }),
    );
    const refusedSave = page.waitForResponse((response) => response.url().endsWith("/play"));
    await enterWord(page, firstWord!);
    await hidePage(page);
    await refusedSave;
    await page.unroute(SAVES);
    // Pause time inside the server's wait so the second word doesn't trigger a save early.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);

    await enterWord(page, secondWord!);
    await expect(feedback(page)).toContainText(`+${scoreWord(secondWord!)}`);
    expect(saves.current()).toBe(1);
    const saved = progressSaved(page, today.date);
    await page.clock.runFor(10_000);
    await saved;

    expect(saves.current()).toBe(2);
    expect(await savedFoundWords(page, today.date)).toEqual([firstWord, secondWord]);
    await expectFoundWords(page, isMobile, [firstWord!, secondWord!]);
  },
);

base("progress is still saved when the browser's storage is full", async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
  });
  await openWordsmith(page);
  const today = await wordsmithPuzzle(page, await todaysDate(page, "anagram"));
  const word = shortestWord(today.definition);

  await enterWord(page, word);
  await expect(feedback(page)).toContainText(`+${scoreWord(word)}`);
  await flushProgressSave(page, today.date);

  expect(await savedFoundWords(page, today.date)).toEqual([word]);
  await expectFoundWords(page, isMobile, [word]);
});

test("words found in two tabs are merged, not lost", async ({ page, context, today, isMobile }) => {
  const [firstWord, secondWord] = shortWords(today.definition);
  const otherTab = await context.newPage();
  await openWordsmith(otherTab);

  await enterWord(page, firstWord!);
  await flushProgressSave(page, today.date);
  await enterWord(otherTab, secondWord!);
  await hidePage(otherTab);

  await expect.poll(() => savedFoundWords(page, today.date)).toEqual([firstWord, secondWord]);
  await expectFoundWords(otherTab, isMobile, [firstWord!, secondWord!]);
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

base("words left unsaved on an earlier day are saved the next time the game is opened", async ({ page }) => {
  const todayDate = await todaysDate(page, "anagram");
  const yesterday = addDays(todayDate, -1);
  base.skip(yesterday < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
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

base(
  "words found offline before midnight are saved with their own date, and still count on the day",
  async ({ browser, baseURL, extraHTTPHeaders }) => {
    const { day, nextDay } = adjacentLiveDays();
    const context = await browser.newContext({
      baseURL,
      extraHTTPHeaders,
      timezoneId: "UTC",
      storageState: howToPlaySeen(baseURL!),
    });
    try {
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
    } finally {
      await context.close();
    }
  },
);

base(
  "a tab left open overnight shows the new day's puzzle when the player comes back to it",
  async ({ browser, baseURL, extraHTTPHeaders }) => {
    const { day, nextDay, startZone, nextDayZone } = adjacentLiveDays();
    const context = await browser.newContext({
      baseURL,
      extraHTTPHeaders,
      timezoneId: startZone,
      storageState: howToPlaySeen(baseURL!),
    });
    try {
      const page = await context.newPage();
      await page.clock.install({ time: new Date(`${day}T12:05:00Z`) });
      await openWordsmith(page);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(day)}`);

      await advanceOvernight(context, page, baseURL!, nextDayZone, nextDay);

      await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(nextDay)}`);
    } finally {
      await context.close();
    }
  },
);

base.describe("a first visit, before the browser has reported its time zone", () => {
  // The tests' server places every visitor in UTC (playwright.config.ts), so these time zones are on another day.
  base(
    "shows and saves today's puzzle for the browser's own date, not the server's guess from the visitor's location",
    async ({ browser, baseURL, extraHTTPHeaders }) => {
      const { timeZone, localDate } = timeZoneOnAnotherDate();
      const context = await browser.newContext({
        baseURL,
        extraHTTPHeaders,
        timezoneId: timeZone,
        storageState: howToPlaySeen(baseURL!),
      });
      try {
        const page = await context.newPage();

        await openWordsmith(page);

        await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(localDate)}`);
        const { definition } = await wordsmithPuzzle(page, localDate);
        await enterWord(page, shortestWord(definition));
        await flushProgressSave(page, localDate);
      } finally {
        await context.close();
      }
    },
  );

  base(
    "a server error while loading the player's own date reaches the site's error page",
    async ({ browser, baseURL, extraHTTPHeaders }) => {
      const { timeZone } = timeZoneOnAnotherDate();
      const context = await browser.newContext({
        baseURL,
        extraHTTPHeaders,
        timezoneId: timeZone,
        storageState: howToPlaySeen(baseURL!),
      });
      try {
        const page = await context.newPage();
        const revalidation = await interceptPuzzleReload(page, "anagram", (route) =>
          route.fulfill({ status: 500, body: "Server error" }),
        );

        await page.goto("/anagram");

        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Error");
        await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
        expect(revalidation.intercepted()).toBeGreaterThan(0);
      } finally {
        await context.close();
      }
    },
  );

  base(
    "if loading the player's own date fails, offers to try again",
    async ({ browser, baseURL, extraHTTPHeaders }) => {
      const { timeZone, localDate } = timeZoneOnAnotherDate();
      const context = await browser.newContext({
        baseURL,
        extraHTTPHeaders,
        timezoneId: timeZone,
        storageState: howToPlaySeen(baseURL!),
      });
      try {
        const page = await context.newPage();
        const revalidation = await interceptPuzzleReload(page, "anagram", (route) =>
          route.abort("internetdisconnected"),
        );

        await page.goto("/anagram");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Couldn't load the puzzle");
        expect(revalidation.intercepted()).toBeGreaterThan(0);

        await revalidation.unroute();
        await page.getByRole("button", { name: "Try again" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(localDate)}`);
      } finally {
        await context.close();
      }
    },
  );
});
