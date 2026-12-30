import { expect, type Page } from "@playwright/test";

import { findMilestone } from "../games/anagram/milestones";
import { outcomeOf } from "../games/anagram/outcome";
import { earliestFirstPuzzleDate } from "../games/catalog";
import { addDays, calendarDateIn } from "../server/shared/calendar-date";
import { shortDate, timeZoneCookie, todaysDate } from "./support/daily-puzzle";
import { guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { test } from "./support/test";
import { enterWord, openWordsmith, wordsmithPuzzle, wordsThatCountForTheStreak } from "./support/wordsmith";

const howEveryoneDid = (page: Page) => page.getByRole("region", { name: "How everyone did" });
const updating = (page: Page) => howEveryoneDid(page).getByText("Updating…");
/** The bar the panel marks as the player's own, by its label. */
const yourBar = (page: Page, label: string) => howEveryoneDid(page).getByText(`${label} · you`, { exact: true });

const PUZZLE_STATS = "**/puzzles/*/stats";
const isPuzzleStats = (url: string) => /\/puzzles\/[^/]+\/stats$/.test(url);

/**
 * Answers stats requests with the server's own stats and the player's own outcome, but says whether the player's play
 * is counted as `counted(attempt)` decides. Other tests play the same puzzles at the same time, so whether the server
 * has counted this player's play yet depends on them (its counting rule and 10-second recount limit are covered by
 * the Worker tests); this keeps the page's behaviour deterministic. Resolves each real answer through `answers`.
 */
async function answerStats(page: Page, counted: (attempt: number) => boolean) {
  const answers: { yourOutcome: unknown }[] = [];
  let attempt = 0;
  await page.route(PUZZLE_STATS, async (route) => {
    attempt += 1;
    const response = await route.fetch();
    const answer = await response.json();
    answers.push(answer);
    return route.fulfill({ response, json: { ...answer, yourPlayCounted: counted(attempt) } });
  });
  return answers;
}

const alwaysCounted = () => true;

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

/** A promise that resolves once `open` is called. */
function gate() {
  let open: (() => void) | undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open?.() };
}

test("after finishing Guesswork, the player's result is picked out as the server returned it", async ({ page }) => {
  const answers = await answerStats(page, alwaysCounted);
  await openGuesswork(page);
  const { answer, wrongGuesses } = await todaysGuesswork(page);
  await guess(page, wrongGuesses[0]!);
  await expect(howEveryoneDid(page)).toHaveCount(0);

  await guess(page, answer);

  await expect(yourBar(page, "2")).toBeVisible();
  expect(answers.at(-1)?.yourOutcome).toEqual({ solved: true, guesses: 2 });
});

test("the panel waits for the final save before asking for the stats", async ({ page }) => {
  await answerStats(page, alwaysCounted);
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);
  const statsRequests: string[] = [];
  page.on("request", (request) => {
    if (isPuzzleStats(request.url())) statsRequests.push(request.url());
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
  await expect(yourBar(page, "1")).toBeVisible();
});

test("once Wordsmith is done, the player's milestone is picked out as the server returned it", async ({ page }) => {
  const answers = await answerStats(page, alwaysCounted);
  await openWordsmith(page);
  const { definition } = await wordsmithPuzzle(page, await todaysDate(page, "anagram"));
  const words = wordsThatCountForTheStreak(definition);
  for (const word of words.slice(0, -1)) {
    // oxlint-disable-next-line no-await-in-loop -- words are found one after another
    await enterWord(page, word);
  }
  await expect(howEveryoneDid(page)).toHaveCount(0);

  await enterWord(page, words.at(-1)!);

  const yourMilestone = outcomeOf(definition, { foundWords: words }).milestone;
  await expect(yourBar(page, findMilestone(yourMilestone).name)).toBeVisible();
  expect(answers.at(-1)?.yourOutcome).toMatchObject({ milestone: yourMilestone, words: words.length });
});

test("when the page moves on to a new day's puzzle, the panel goes with the old one", async ({
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  const timeZone = "Etc/GMT+12";
  const day = calendarDateIn(timeZone, new Date())!;
  test.skip(day < earliestFirstPuzzleDate(), "There is no puzzle before the first day");
  const context = await browser.newContext({ baseURL, extraHTTPHeaders, timezoneId: timeZone });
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
  let failing = true;
  await page.route(PUZZLE_STATS, async (route) => {
    if (failing) return route.fulfill({ status: 500 });
    const response = await route.fetch();
    return route.fulfill({ response, json: { ...(await response.json()), yourPlayCounted: true } });
  });
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);

  await guess(page, answer);
  await expect(howEveryoneDid(page).getByRole("alert")).toContainText("Couldn't load how everyone did");

  failing = false;
  await howEveryoneDid(page).getByRole("button", { name: "Try again" }).click();
  await expect(yourBar(page, "1")).toBeVisible();
});

test("if the server says there have been too many asks, the panel asks again when it says to", async ({ page }) => {
  let asks = 0;
  await page.route(PUZZLE_STATS, async (route) => {
    asks += 1;
    if (asks === 1) {
      return route.fulfill({ status: 429, headers: { "Retry-After": "10" }, json: { error: "rate_limited" } });
    }
    const response = await route.fetch();
    return route.fulfill({ response, json: { ...(await response.json()), yourPlayCounted: true } });
  });
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);

  await guess(page, answer);
  await expect.poll(() => asks).toBe(1);
  await expect(howEveryoneDid(page)).toContainText("Loading…");

  await page.clock.fastForward(10_000);
  await expect(yourBar(page, "1")).toBeVisible();
  await expect(howEveryoneDid(page).getByRole("alert")).toHaveCount(0);
});

test("if the server keeps saying there have been too many asks, the panel stops asking and says so", async ({
  page,
}) => {
  let asks = 0;
  await page.route(PUZZLE_STATS, (route) => {
    asks += 1;
    return route.fulfill({ status: 429, headers: { "Retry-After": "10" }, json: { error: "rate_limited" } });
  });
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);

  await guess(page, answer);
  for (let ask = 1; ask <= 3; ask++) {
    // oxlint-disable-next-line no-await-in-loop -- each ask comes once the one before has been answered
    await expect.poll(() => asks).toBe(ask);
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(10_000);
  }

  await expect(howEveryoneDid(page).getByRole("alert")).toContainText("Couldn't load how everyone did");
  await page.clock.fastForward(60_000);
  expect(asks).toBe(4);
});

test("until the server counts the player's play, the panel says it's updating and asks again", async ({ page }) => {
  await answerStats(page, (attempt) => attempt > 1);
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);

  await guess(page, answer);
  await expect(updating(page)).toBeVisible();
  await expect(yourBar(page, "1")).toHaveCount(0);

  await page.clock.fastForward(10_000);
  await expect(yourBar(page, "1")).toBeVisible();
  await expect(updating(page)).toBeHidden();
});

test("after three answers that don't count the play, the panel shows the stats as they are", async ({ page }) => {
  await answerStats(page, () => false);
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);
  const statsRequests: string[] = [];
  page.on("request", (request) => {
    if (isPuzzleStats(request.url())) statsRequests.push(request.url());
  });

  await guess(page, answer);
  await expect(updating(page)).toBeVisible();
  // Each answer schedules the next ask once it has landed, so keep moving the clock on until the third goes out.
  await expect(async () => {
    await page.clock.fastForward(10_000);
    expect(statsRequests.length).toBe(3);
  }).toPass();

  await expect(updating(page)).toBeHidden();
  await expect(howEveryoneDid(page).getByText("Players", { exact: true })).toBeVisible();
  await expect(yourBar(page, "1")).toHaveCount(0);
  await page.clock.fastForward(30_000);
  expect(statsRequests).toHaveLength(3);
});

test("if asking again fails, the panel keeps the stats it has and stops updating", async ({ page }) => {
  let asked = 0;
  await page.route(PUZZLE_STATS, async (route) => {
    asked += 1;
    if (asked > 1) return route.fulfill({ status: 500 });
    const response = await route.fetch();
    return route.fulfill({ response, json: { ...(await response.json()), yourPlayCounted: false } });
  });
  await openGuesswork(page);
  const { answer } = await todaysGuesswork(page);

  await guess(page, answer);
  await expect(updating(page)).toBeVisible();
  await expect(async () => {
    await page.clock.fastForward(10_000);
    expect(asked).toBe(2);
  }).toPass();

  await expect(updating(page)).toBeHidden();
  await expect(howEveryoneDid(page).getByText("Players", { exact: true })).toBeVisible();
  await expect(howEveryoneDid(page).getByRole("alert")).toHaveCount(0);
});
