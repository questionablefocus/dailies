import { expect, type Page, type Route } from "@playwright/test";

import { LONGEST_WAIT_BEFORE_SENDING_MS, QUIET_BEFORE_SENDING_MS } from "../app/play/save-timing";
import { progressSaved } from "./support/daily-puzzle";
import { cell, enter, playElsewhereAndReload, savedMoves, solvingMoves, test } from "./support/sudoku";

const SAVES = "**/play";

type SolvingMove = ReturnType<typeof solvingMoves>[number];

/** Counts the page's saves from here on. */
function countSaves(page: Page) {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/play")) count += 1;
  });
  return {
    /** The saves sent so far, once every request the page made before now has been reported. */
    async sent(): Promise<number> {
      await page.evaluate(() => fetch("/api/health"));
      return count;
    },
  };
}

/** Stops the page's clock from here on, so progress waiting for the player to stop is never sent by the wait. */
async function stopTheClock(page: Page) {
  await page.clock.install();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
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

async function hideThePage(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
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

test("quick moves are sent as one save, a few seconds after the last", async ({ page, today }) => {
  await stopTheClock(page);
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

test("moves that keep coming are still saved, after the longest wait", async ({ page, today }) => {
  await stopTheClock(page);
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

test("the move that solves the puzzle is saved at once, and how everyone did shows", async ({ page, today }) => {
  const moves = solvingMoves(today);
  await page.clock.install();
  await playElsewhereAndReload(page, today, moves.slice(0, -1));
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);

  const saved = progressSaved(page, today.date);
  await enter(page, moves.at(-1)!.cell, moves.at(-1)!.digit);
  await saved;

  await expect(page.getByRole("region", { name: "How everyone did" })).toBeVisible();
  expect(await savedMoves(page, today.date)).toEqual(moves);
});

test("progress is saved at once when the page is hidden", async ({ page, today }) => {
  await stopTheClock(page);
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  const saved = progressSaved(page, today.date);
  await hideThePage(page);
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([move]);
});

test("progress is saved at once on pagehide alone", async ({ page, today }) => {
  await stopTheClock(page);
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  const saved = progressSaved(page, today.date);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  await saved;
  expect(await savedMoves(page, today.date)).toEqual([move]);
});

test("hiding the page while a save is on its way sends the newest move once that save is back, even if it failed", async ({
  page,
  today,
}) => {
  await stopTheClock(page);
  const [first, second] = solvingMoves(today);
  const save = await holdTheNextSave(page, (route) => route.abort("internetdisconnected"));
  await makeMove(page, first!);
  await hideThePage(page);
  await save.reached;
  await makeMove(page, second!);

  await hideThePage(page);
  save.letThrough();

  await expect.poll(() => savedMoves(page, today.date)).toEqual([first, second]);
});

test("a solve made while a save is on its way is saved, even once the player has gone to another game's page", async ({
  page,
  today,
}) => {
  const moves = solvingMoves(today);
  await page.clock.install();
  await playElsewhereAndReload(page, today, moves.slice(0, -2));
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  const save = await holdTheNextSave(page, (route) => route.continue());
  await makeMove(page, moves.at(-2)!);
  await page.clock.runFor(QUIET_BEFORE_SENDING_MS);
  await save.reached;

  await makeMove(page, moves.at(-1)!);
  // Another game's page reads nothing of this play, so only the game page's own send on leaving (pause) saves it.
  await letTheClockRun(page);
  await navigateInTheApp(page, "/word-guess");
  await expect(page).toHaveURL(/\/word-guess$/);
  save.letThrough();

  await expect.poll(() => savedMoves(page, today.date)).toEqual(moves);
});

test("going to another game's page saves the latest move", async ({ page, today }) => {
  await stopTheClock(page);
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
  today,
}) => {
  const moves = solvingMoves(today);
  await page.clock.install();
  await playElsewhereAndReload(page, today, moves.slice(0, -2));
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  const save = await holdTheNextSave(page, (route) => route.continue());
  await makeMove(page, moves.at(-2)!);
  await page.clock.runFor(QUIET_BEFORE_SENDING_MS);
  await save.reached;
  await makeMove(page, moves.at(-1)!);

  await page.getByRole("link", { name: "Dailies", exact: true }).click();
  save.letThrough();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: /^Sudoku / })).toHaveAccessibleName(/ Done /);
  expect(await savedMoves(page, today.date)).toEqual(moves);
});

test("closing the tab saves the latest move for the player", async ({ page, context, today }) => {
  const [first, second] = solvingMoves(today);
  // A save that outlives its page doesn't get the test's own address (support/test.ts), so the play is started here:
  // a new player's first save, from the one address all such saves share, could be held back by its rate limit.
  await page.clock.install();
  await playElsewhereAndReload(page, today, [first!]);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  await makeMove(page, second!);

  const otherTab = await context.newPage();
  await page.close({ runBeforeUnload: true });

  // Asked for with the player's cookie: the save outlived the tab and carried the cookie.
  await expect.poll(() => savedMoves(otherTab, today.date)).toEqual([first, second]);
});

test("a move made just before a reload is still there after it, and saved", async ({ page, today }) => {
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  await page.reload();

  await expect(cell(page, move!.cell)).toHaveAccessibleName(new RegExp(`^${move!.digit}, `));
  await expect.poll(() => savedMoves(page, today.date)).toEqual([move]);
});

test("a page opened before progress is sent carries on from it, from this browser, and saves it", async ({
  page,
  context,
  today,
}) => {
  await stopTheClock(page);
  const [move] = solvingMoves(today);
  await makeMove(page, move!);

  const nextPage = await context.newPage();
  expect(await savedMoves(nextPage, today.date)).toBeUndefined();
  const saved = progressSaved(nextPage, today.date);
  await nextPage.goto("/sudoku");

  await expect(cell(nextPage, move!.cell)).toHaveAccessibleName(new RegExp(`^${move!.digit}, `));
  await saved;
  expect(await savedMoves(nextPage, today.date)).toEqual([move]);
});

test("a save another save of the play beat is sent again at once, and only once", async ({ page, today }) => {
  await stopTheClock(page);
  const [move] = solvingMoves(today);
  await page.route(
    SAVES,
    (route) => route.fulfill({ status: 409, contentType: "application/json", body: '{"error":"conflict"}' }),
    { times: 2 },
  );
  const saves = countSaves(page);
  await makeMove(page, move!);

  await hideThePage(page);

  await expect.poll(() => saves.sent()).toBe(2);
  await page.clock.runFor(1_000);
  expect(await saves.sent()).toBe(2);
});

test("going to the home page doesn't wait out a server's wait after a 429 that runs past the give-up", async ({
  page,
  today,
}) => {
  await stopTheClock(page);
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
  await hideThePage(page);
  await refused;

  // The page's clock is stopped, so only a flush that gives up at once lets the home page load.
  await page.getByRole("link", { name: "Dailies", exact: true }).click();

  await expect(page).toHaveURL(/\/$/);
});
