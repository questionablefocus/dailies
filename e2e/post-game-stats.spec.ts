import { expect, type Page, test } from "@playwright/test";

import { findMilestone } from "../games/anagram/milestones";
import { outcomeOf } from "../games/anagram/outcome";
import { earliestFirstPuzzleDate } from "../games/catalog";
import { addDays, calendarDateIn } from "../server/shared/calendar-date";
import { shortDate, timeZoneCookie, todaysDate } from "./support/daily-puzzle";
import { guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { enterWord, openWordsmith, wordsmithPuzzle, wordsThatCountForTheStreak } from "./support/wordsmith";

const howEveryoneDid = (page: Page) => page.getByRole("region", { name: "How everyone did" });
/** The bar the panel marks as the player's own, by its label. */
const yourBar = (page: Page, label: string) => howEveryoneDid(page).getByText(`${label} · you`, { exact: true });

/** The server may not count a play it saw moments ago until it recounts (every 10 s), so allow for one recount. */
const COUNTED_WITHIN = { timeout: 15_000 };

/** Resolves with the stats answer once the server says it counts the player's play. */
function statsCountingYourPlay(page: Page) {
  return page
    .waitForResponse(
      async (response) => response.url().endsWith("/stats") && (await response.json()).yourPlayCounted === true,
      COUNTED_WITHIN,
    )
    .then((response) => response.json());
}

/** A promise that resolves once `open` is called. */
function gate() {
  let open: (() => void) | undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open?.() };
}

test("after finishing Guesswork, the player's result is picked out as the server counted it", async ({ page }) => {
  await openGuesswork(page);
  const { answer, wrongGuesses } = await todaysGuesswork(page);
  await guess(page, wrongGuesses[0]!);
  await expect(howEveryoneDid(page)).toHaveCount(0);

  const counted = statsCountingYourPlay(page);
  await guess(page, answer);

  expect((await counted).yourOutcome).toEqual({ solved: true, guesses: 2 });
  await expect(yourBar(page, "2")).toBeVisible();
});

test("the panel waits for the final save, so the player's play is in the stats", async ({ page }) => {
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);
  const statsRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/stats")) statsRequests.push(request.url());
  });
  const heldSave = gate();
  const saveHeld = new Promise<void>((resolve) => {
    void page.route("**/play", async (route) => {
      resolve();
      await heldSave.opened;
      await route.continue();
    });
  });

  await guess(page, answer);
  await saveHeld;
  await expect(page.getByRole("heading", { name: "Solved in 1 guess" })).toBeVisible();
  expect(statsRequests).toEqual([]);
  await expect(howEveryoneDid(page)).toHaveCount(0);

  heldSave.open();
  await expect(yourBar(page, "1")).toBeVisible(COUNTED_WITHIN);
});

test("once Wordsmith reaches Getting going, the player's milestone is picked out as the server counted it", async ({
  page,
}) => {
  await openWordsmith(page);
  const { definition } = await wordsmithPuzzle(page, await todaysDate(page, "anagram"));
  const words = wordsThatCountForTheStreak(definition);
  for (const word of words.slice(0, -1)) {
    // oxlint-disable-next-line no-await-in-loop -- words are found one after another
    await enterWord(page, word);
  }
  await expect(howEveryoneDid(page)).toHaveCount(0);

  const counted = statsCountingYourPlay(page);
  await enterWord(page, words.at(-1)!);

  const yourMilestone = outcomeOf(definition, { foundWords: words }).milestone;
  expect((await counted).yourOutcome).toMatchObject({ milestone: yourMilestone, words: words.length });
  await expect(yourBar(page, findMilestone(yourMilestone).name)).toBeVisible();
});

test("when the page moves on to a new day's puzzle, the panel goes with the old one", async ({ browser, baseURL }) => {
  const timeZone = "Etc/GMT+12";
  const day = calendarDateIn(timeZone, new Date())!;
  test.skip(day < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  const context = await browser.newContext({ baseURL, timezoneId: timeZone });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(`${day}T23:58:00-12:00`) });
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);
  await guess(page, answer);
  await expect(howEveryoneDid(page)).toBeVisible();

  // The server's clock is the real one, so move the player a day ahead (UTC+12) for the night to pass there too.
  await context.addCookies([{ ...timeZoneCookie(baseURL!), value: "Etc/GMT-12" }]);
  await page.clock.setSystemTime(new Date(`${addDays(day, 1)}T00:02:00-12:00`));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));

  await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(addDays(day, 1))}`);
  await expect(howEveryoneDid(page)).toHaveCount(0);
  await context.close();
});

test("if how everyone did can't be loaded, the panel says so and can try again", async ({ page }) => {
  const STATS = "**/stats";
  await page.route(STATS, (route) => route.fulfill({ status: 500 }));
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);

  await guess(page, answer);
  await expect(howEveryoneDid(page).getByRole("alert")).toContainText("Couldn't load how everyone did");

  await page.unroute(STATS);
  await howEveryoneDid(page).getByRole("button", { name: "Try again" }).click();
  await expect(yourBar(page, "1")).toBeVisible(COUNTED_WITHIN);
});
