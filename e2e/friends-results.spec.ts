import { expect, type Page, type Response } from "@playwright/test";

import type { NumberCrossPuzzle } from "../games/number-cross/puzzle";
import type { PublicTargetPuzzle } from "../games/target/puzzle";
import { addDays } from "../server/shared/calendar-date";
import { progressSaved, puzzleFor, saveProgressViaApi, todaysDate } from "./support/daily-puzzle";
import { startFriendsAs } from "./support/friends";
import { guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { mistakes, solvingMoves } from "./support/number-cross";
import { newEmail, signInFromTheHeader } from "./support/signing-in";
import { openTarget, playSteps, withParSolution } from "./support/target";
import { test } from "./support/test";

const friendsPanel = (page: Page) => page.getByRole("region", { name: "Friends" });
const friendRows = (page: Page) => friendsPanel(page).getByRole("listitem");

/**
 * Solves today's Guesswork through the API, as another device would, then opens it by its date (solved, it needs no word
 * list), so a new day starting mid-test can't open another puzzle.
 */
async function solveTodaysGuessworkAndOpenIt(page: Page) {
  const today = await todaysGuesswork(page);
  await saveProgressViaApi(page, "word-guess", today.date, { guesses: [today.answer] });
  await page.goto(`/word-guess/${today.date}`);
}

declare global {
  interface Window {
    /** When each results panel's fade began, by its heading's ID, from `recordWhenResultsFadeIn`. */
    resultsFadedInAt: Record<string, number>;
    /** Whether the Friends panel has appeared on the page at all, from `sessionEndsMidVisit`. */
    friendsPanelShown: boolean;
  }
}

/** Records, in `window.resultsFadedInAt`, when each results panel on the page starts fading in. */
async function recordWhenResultsFadeIn(page: Page) {
  await page.evaluate(() => {
    window.resultsFadedInAt = {};
    document.addEventListener("animationstart", (event) => {
      const heading =
        event.animationName === "results-in" && event.target instanceof Element && event.target.querySelector("h2");
      if (heading) window.resultsFadedInAt[heading.id] = event.timeStamp;
    });
  });
}

/** `page`, on its Friends page, follows whoever has `code`. */
async function follow(page: Page, code: string) {
  await page.getByRole("textbox", { name: "Your friend's code" }).fill(code);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(page.getByText(/^You're following /)).toBeVisible();
}

test("a friend finishes, you finish, and you see how they did below How everyone did", async ({ browser, page }) => {
  const samsPhone = await browser.newPage();
  const samsCode = await startFriendsAs(samsPhone, "Sam");
  await startFriendsAs(page, "Alex");
  await follow(page, samsCode);
  const today = await todaysGuesswork(samsPhone);
  await saveProgressViaApi(samsPhone, "word-guess", today.date, { guesses: [today.wrongGuesses[0], today.answer] });

  await openGuesswork(page, `/word-guess/${today.date}`);
  await expect(friendsPanel(page)).toBeHidden();
  const saved = progressSaved(page, today.date);
  await guess(page, today.answer);
  await saved;

  await expect(page.getByRole("region", { name: "How everyone did" })).toBeVisible();
  await expect(friendRows(page)).toHaveCount(1);
  await expect(friendRows(page)).toContainText(["Sam"]);
  await expect(friendRows(page)).toContainText(["Solved in 2"]);
  await samsPhone.close();
});

test("a friend's Target play that isn't solved yet shows as Playing, with no result", async ({ browser, page }) => {
  const samsPhone = await browser.newPage();
  const samsCode = await startFriendsAs(samsPhone, "Sam");
  await startFriendsAs(page, "Alex");
  await follow(page, samsCode);
  const date = await todaysDate(page, "target");
  await saveProgressViaApi(samsPhone, "target", date, { started: true, steps: [] });

  await openTarget(page, `/target/${date}`);
  const puzzle = withParSolution((await puzzleFor<PublicTargetPuzzle>(page, "target", date)).definition);
  await playSteps(page, puzzle, puzzle.solution);

  await expect(friendRows(page)).toHaveCount(1);
  await expect(friendRows(page)).toContainText(["Sam"]);
  await expect(friendRows(page)).toContainText(["Playing"]);
  await samsPhone.close();
});

test("someone signed in who follows nobody is asked to follow friends", async ({ page }) => {
  await signInFromTheHeader(page, newEmail());
  await solveTodaysGuessworkAndOpenIt(page);

  await expect(friendsPanel(page).getByRole("link", { name: "Follow friends to see how they did" })).toHaveAttribute(
    "href",
    "/friends",
  );
});

test("someone signed out gets no Friends panel, and nothing is asked for it", async ({ page }) => {
  const friendsAsked: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/friends")) friendsAsked.push(request.url());
  });
  await solveTodaysGuessworkAndOpenIt(page);

  await expect(page.getByRole("region", { name: "How everyone did" })).toBeVisible();
  await expect(friendsPanel(page)).toBeHidden();
  expect(friendsAsked).toEqual([]);
});

test("on a 375px phone, a long result goes under the friend's name rather than cutting it short", async ({
  browser,
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const theirPhone = await browser.newPage();
  const theirCode = await startFriendsAs(theirPhone, "Alexandria");
  await startFriendsAs(page, "Sam");
  await follow(page, theirCode);
  const yesterday = addDays(await todaysDate(page, "number-cross"), -1);
  const { definition } = await puzzleFor<NumberCrossPuzzle>(page, "number-cross", yesterday);
  const restartedThenSolved = [...mistakes(definition, 3), { action: "restart" }, ...solvingMoves(definition)];
  await saveProgressViaApi(
    theirPhone,
    "number-cross",
    yesterday,
    { moves: restartedThenSolved },
    addDays(yesterday, 1),
  );
  // Played today, as the friend did: after 12:00 UTC no one on Earth is still on yesterday, so a save dated
  // yesterday would be refused.
  await saveProgressViaApi(page, "number-cross", yesterday, { moves: solvingMoves(definition) }, addDays(yesterday, 1));

  await page.goto(`/number-cross/${yesterday}`);

  await expect(friendRows(page)).toContainText(["Solved · 3 lives left · 1 restart (later)"]);
  const name = friendRows(page).getByText("Alexandria", { exact: true });
  expect(await name.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await theirPhone.close();
});

/**
 * Answers `page`'s asks for friends' results with a 401, as after the session ended in another tab, and records in
 * `window.friendsPanelShown` whether the Friends panel ever appears, even for a moment.
 */
async function sessionEndsMidVisit(page: Page) {
  await page.route("**/api/v1/games/*/puzzles/*/friends", (route) =>
    route.fulfill({ status: 401, json: { error: "sign_in_required" } }),
  );
  await page.addInitScript(() => {
    window.friendsPanelShown = false;
    new MutationObserver(() => {
      if (document.getElementById("friends-results")) window.friendsPanelShown = true;
    }).observe(document, { childList: true, subtree: true });
  });
}

/** Waits until the page has had its friends' results answered and drawn whatever it draws for the answer. */
async function friendsAnswerHandled(page: Page, answered: Promise<Response>) {
  await (await answered).finished();
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
}

test("a session that ended since the page loaded shows no Friends panel on a finished puzzle", async ({ page }) => {
  await signInFromTheHeader(page, newEmail());
  await sessionEndsMidVisit(page);
  const friendsAnswered = page.waitForResponse((response) => response.url().endsWith("/friends"));

  await solveTodaysGuessworkAndOpenIt(page);
  await friendsAnswerHandled(page, friendsAnswered);

  await expect(page.getByRole("region", { name: "How everyone did" })).toBeVisible();
  expect(await page.evaluate(() => window.friendsPanelShown)).toBe(false);
});

test("a session that ended since the page loaded shows no Friends panel, not even for a moment, on a fresh finish", async ({
  page,
}) => {
  await signInFromTheHeader(page, newEmail());
  await sessionEndsMidVisit(page);
  const today = await todaysGuesswork(page);
  await openGuesswork(page, `/word-guess/${today.date}`);
  const friendsAnswered = page.waitForResponse((response) => response.url().endsWith("/friends"));

  await guess(page, today.answer);
  await friendsAnswerHandled(page, friendsAnswered);

  await expect(page.getByRole("region", { name: "How everyone did" })).toBeAttached();
  expect(await page.evaluate(() => window.friendsPanelShown)).toBe(false);
});

test("a fresh Guesswork finish fades Friends in together with How everyone did, and a reload shows both at once", async ({
  page,
}) => {
  await signInFromTheHeader(page, newEmail());
  const today = await todaysGuesswork(page);
  await openGuesswork(page, `/word-guess/${today.date}`);
  const howEveryoneDid = page.getByRole("region", { name: "How everyone did" });
  await recordWhenResultsFadeIn(page);
  // A slow answer, as on a slow network: the fade mustn't wait for it.
  await page.route("**/api/v1/games/*/puzzles/*/friends", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  const saved = progressSaved(page, today.date);

  await guess(page, today.answer);
  await saved;

  await expect(howEveryoneDid).toHaveCSS("animation-name", "results-in");
  await expect(friendsPanel(page)).toHaveCSS("animation-name", "results-in");
  await expect.poll(() => page.evaluate(() => Object.keys(window.resultsFadedInAt))).toHaveLength(2);
  const fadedInAt = await page.evaluate(() => window.resultsFadedInAt);
  expect(Math.abs(fadedInAt["how-everyone-did"]! - fadedInAt["friends-results"]!)).toBeLessThan(50);
  await expect(friendsPanel(page).getByRole("link", { name: "Follow friends to see how they did" })).toBeVisible();

  await page.reload();

  await expect(friendsPanel(page)).toBeVisible();
  await expect(howEveryoneDid).toHaveCSS("animation-name", "none");
  await expect(friendsPanel(page)).toHaveCSS("animation-name", "none");
});
