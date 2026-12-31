import { expect, type Page, type Route } from "@playwright/test";

import { LONGEST_WAIT_BEFORE_SENDING_MS, QUIET_BEFORE_SENDING_MS } from "../app/play/save-timing";
import { countSaves, hidePage, progressSaved, saveProgressViaApi, todaysDate } from "./support/daily-puzzle";
import { cell, type DailySudoku, enter, openSudoku, savedMoves, solvingMoves, sudokuPuzzle } from "./support/sudoku";
import { test } from "./support/test";

const SAVES = "**/play";

type SolvingMove = ReturnType<typeof solvingMoves>[number];

/** Opens Sudoku with a paused Playwright clock in a single navigation, so debounce timers only advance when asked. */
async function openWithPausedClock(page: Page, seededMoves?: readonly SolvingMove[]): Promise<DailySudoku> {
  const date = await todaysDate(page, "sudoku");
  const today = await sudokuPuzzle(page, date);
  if (seededMoves && seededMoves.length > 0) {
    await saveProgressViaApi(page, "sudoku", date, { moves: seededMoves });
  }
  await page.clock.install();
  await openSudoku(page);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  return today;
}

/**
 * Lets the page's timers run again before an in-app navigation to a game page: React Router's navigation to a page
 * with a `clientLoader` waits on a timer, which a paused clock would hold forever.
 */
async function letTheClockRun(page: Page) {
  await page.clock.resume();
}

/**
 * Goes to `path` as a link in the app would, without loading a new document. No game page links to another game's,
 * so this uses the router React Router puts on `window` in the browser.
 */
async function navigateInTheApp(page: Page, path: string) {
  await page.evaluate(async (to) => {
    const router = Reflect.get(window, "__reactRouterDataRouter") as { navigate(to: string): Promise<void> };
    await router.navigate(to);
  }, path);
}

async function makeMove(page: Page, move: SolvingMove) {
  await enter(page, move.cell, move.digit);
  await expect(cell(page, move.cell)).toHaveAccessibleName(new RegExp(`^${move.digit}, `));
}

/** Holds the page's next save until `letThrough` is called, then answers it with `answer`. */
async function holdTheNextSave(page: Page, answer: (route: Route) => Promise<void>) {
  let letThrough: (() => void) | undefined;
  let reachedTheServer: (() => void) | undefined;
  const released = new Promise<void>((resolve) => {
    letThrough = resolve;
  });
  const reached = new Promise<void>((resolve) => {
    reachedTheServer = resolve;
  });
  await page.route(
    SAVES,
    async (route) => {
      reachedTheServer?.();
      await released;
      await answer(route);
    },
    { times: 1 },
  );
  return { reached, letThrough: () => letThrough?.() };
}

test("quick moves are batched into one save after the player pauses", async ({ page }) => {
  const today = await openWithPausedClock(page);
  const moves = solvingMoves(today).slice(0, 3);
  const saves = countSaves(page);

  for (const move of moves) {
    // oxlint-disable-next-line no-await-in-loop -- moves are made one after another
    await makeMove(page, move);
  }
  await page.clock.runFor(QUIET_BEFORE_SENDING_MS - 1_000);
  expect(await saves.sent()).toBe(0);

  const saved = progressSaved(page, today.date);
  await page.clock.runFor(1_000);
  await saved;
  await page.clock.runFor(QUIET_BEFORE_SENDING_MS);
  expect(await saves.sent()).toBe(1);
  expect(await savedMoves(page, today.date)).toEqual(moves);
});

test("continuous moves are still saved once the longest wait elapses", async ({ page }) => {
  const today = await openWithPausedClock(page);
  const gapMs = QUIET_BEFORE_SENDING_MS / 2;
  const moves = solvingMoves(today).slice(0, LONGEST_WAIT_BEFORE_SENDING_MS / gapMs);
  const saves = countSaves(page);
  const saved = progressSaved(page, today.date);

  for (const move of moves) {
    // oxlint-disable-next-line no-await-in-loop -- moves are made one after another
    await makeMove(page, move);
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.runFor(gapMs);
  }

  await saved;
  expect(await saves.sent()).toBe(1);
  expect(await savedMoves(page, today.date)).toEqual(moves);
});

test("the move that solves the puzzle is saved at once, and how everyone did shows", async ({ page }) => {
  const date = await todaysDate(page, "sudoku");
  const allMoves = solvingMoves(await sudokuPuzzle(page, date));
  const today = await openWithPausedClock(page, allMoves.slice(0, -1));

  const saved = progressSaved(page, today.date);
  await enter(page, allMoves.at(-1)!.cell, allMoves.at(-1)!.digit);
  await saved;

  await expect(page.getByRole("region", { name: "How everyone did" })).toBeVisible();
  expect(await savedMoves(page, today.date)).toEqual(allMoves);
});

test("progress is saved at once when the page is hidden", async ({ page }) => {
  const today = await openWithPausedClock(page);
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  const saved = progressSaved(page, today.date);
  await hidePage(page);
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([move]);
});

test("progress is saved at once on pagehide alone", async ({ page }) => {
  const today = await openWithPausedClock(page);
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  const saved = progressSaved(page, today.date);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([move]);
});

test("hiding the page while a save is on its way sends the newest move once that save is back, even if it failed", async ({
  page,
}) => {
  const today = await openWithPausedClock(page);
  const [first, second] = solvingMoves(today);
  const save = await holdTheNextSave(page, (route) => route.abort("internetdisconnected"));
  await makeMove(page, first!);
  await hidePage(page);
  await save.reached;
  await makeMove(page, second!);

  await hidePage(page);
  save.letThrough();

  await expect.poll(() => savedMoves(page, today.date)).toEqual([first, second]);
});

test("a solve made while a save is on its way is saved, even once the player has gone to another game's page", async ({
  page,
}) => {
  const date = await todaysDate(page, "sudoku");
  const allMoves = solvingMoves(await sudokuPuzzle(page, date));
  const today = await openWithPausedClock(page, allMoves.slice(0, -2));
  const save = await holdTheNextSave(page, (route) => route.continue());
  await makeMove(page, allMoves.at(-2)!);
  await page.clock.runFor(QUIET_BEFORE_SENDING_MS);
  await save.reached;

  await makeMove(page, allMoves.at(-1)!);
  await letTheClockRun(page);
  await navigateInTheApp(page, "/word-guess");
  await expect(page).toHaveURL(/\/word-guess$/);
  save.letThrough();

  await expect.poll(() => savedMoves(page, today.date)).toEqual(allMoves);
});

test("going to another game's page saves the latest move", async ({ page }) => {
  const today = await openWithPausedClock(page);
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  const saved = progressSaved(page, today.date);
  await letTheClockRun(page);
  await navigateInTheApp(page, "/word-guess");
  await expect(page).toHaveURL(/\/word-guess$/);
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([move]);
});

test("going to the home page waits for a save on its way and the move after it, then shows the play", async ({
  page,
}) => {
  const date = await todaysDate(page, "sudoku");
  const allMoves = solvingMoves(await sudokuPuzzle(page, date));
  const today = await openWithPausedClock(page, allMoves.slice(0, -2));
  const save = await holdTheNextSave(page, (route) => route.continue());
  await makeMove(page, allMoves.at(-2)!);
  await page.clock.runFor(QUIET_BEFORE_SENDING_MS);
  await save.reached;
  await makeMove(page, allMoves.at(-1)!);

  await page.getByRole("link", { name: "Dailies", exact: true }).click();
  save.letThrough();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: /^Sudoku / })).toHaveAccessibleName(/ Done /);
  expect(await savedMoves(page, today.date)).toEqual(allMoves);
});

test("closing the tab saves the latest move for the player", async ({ page, context }) => {
  const date = await todaysDate(page, "sudoku");
  const [first, second] = solvingMoves(await sudokuPuzzle(page, date));
  // Start the play first so the keepalive save on tab close doesn't hit the shared first-save rate limit.
  const today = await openWithPausedClock(page, [first!]);
  await makeMove(page, second!);

  const otherTab = await context.newPage();
  await page.close({ runBeforeUnload: true });

  await expect.poll(() => savedMoves(otherTab, today.date)).toEqual([first, second]);
});

test("a move made just before a reload is still there after it, and saved", async ({ page }) => {
  await openSudoku(page);
  const today = await sudokuPuzzle(page, await todaysDate(page, "sudoku"));
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  await page.reload();

  await expect(cell(page, move!.cell)).toHaveAccessibleName(new RegExp(`^${move!.digit}, `));
  await expect.poll(() => savedMoves(page, today.date)).toEqual([move]);
});

test("a page opened before progress is sent carries on from it, from this browser, and saves it", async ({
  page,
  context,
}) => {
  const today = await openWithPausedClock(page);
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  const nextPage = await context.newPage();
  expect(await savedMoves(nextPage, today.date)).toBeUndefined();
  const saved = progressSaved(nextPage, today.date);
  await openSudoku(nextPage);

  await expect(cell(nextPage, move!.cell)).toHaveAccessibleName(new RegExp(`^${move!.digit}, `));
  await saved;
  expect(await savedMoves(nextPage, today.date)).toEqual([move]);
});

test("a 409 conflict retries once immediately and succeeds on the retry", async ({ page }) => {
  const today = await openWithPausedClock(page);
  const [move] = solvingMoves(today);
  await page.route(
    SAVES,
    (route) => route.fulfill({ status: 409, contentType: "application/json", body: '{"error":"conflict"}' }),
    { times: 1 },
  );
  const saves = countSaves(page);
  await makeMove(page, move!);

  const saved = progressSaved(page, today.date);
  await hidePage(page);
  await saved;

  expect(await saves.sent()).toBe(2);
  expect(await savedMoves(page, today.date)).toEqual([move]);
});

test("a second 409 conflict in a row stops retrying immediately instead of looping", async ({ page }) => {
  const today = await openWithPausedClock(page);
  const [move] = solvingMoves(today);
  await page.route(
    SAVES,
    (route) => route.fulfill({ status: 409, contentType: "application/json", body: '{"error":"conflict"}' }),
    { times: 2 },
  );
  const saves = countSaves(page);
  await makeMove(page, move!);

  await hidePage(page);

  await expect.poll(() => saves.sent()).toBe(2);
  await page.clock.runFor(1_000);
  expect(await saves.sent()).toBe(2);
});

test("a permanent 422 rejection discards the bad snapshot so later valid moves still save cleanly", async ({
  page,
  context,
}) => {
  const today = await openWithPausedClock(page);
  const [first, second] = solvingMoves(today);
  await page.route(
    SAVES,
    (route) => route.fulfill({ status: 422, contentType: "application/json", body: '{"error":"invalid_progress"}' }),
    { times: 1 },
  );
  const rejected = page.waitForResponse((response) => response.url().endsWith("/play") && response.status() === 422);
  await makeMove(page, first!);
  await hidePage(page);
  await rejected;

  // Reopen in a new tab: the rejected snapshot was discarded (no endless retries), and a fresh valid move saves.
  const nextTab = await context.newPage();
  const nextSaves = countSaves(nextTab);
  await openSudoku(nextTab);
  expect(await nextSaves.sent()).toBe(0);

  await makeMove(nextTab, second!);
  const saved = progressSaved(nextTab, today.date);
  await hidePage(nextTab);
  await saved;
  expect(await savedMoves(nextTab, today.date)).toEqual([second]);
});

test("going to the home page doesn't wait out a server's wait after a 429 that runs past the give-up", async ({
  page,
}) => {
  const today = await openWithPausedClock(page);
  const [move] = solvingMoves(today);
  await page.route(
    SAVES,
    (route) =>
      route.fulfill({
        status: 429,
        headers: { "Retry-After": "30" },
        contentType: "application/json",
        body: '{"error":"rate_limited"}',
      }),
    { times: 1 },
  );
  const refused = page.waitForResponse((response) => response.url().endsWith("/play") && response.status() === 429);
  await makeMove(page, move!);
  await hidePage(page);
  await refused;

  // The page's clock is stopped, so only a flush that gives up at once lets the home page load.
  await page.getByRole("link", { name: "Dailies", exact: true }).click();

  await expect(page).toHaveURL(/\/$/);
});
