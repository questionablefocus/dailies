import { expect, type Page } from "@playwright/test";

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

/** Solves today's Guesswork through the API, as another device would, then opens it (solved, it needs no word list). */
async function solveTodaysGuessworkAndOpenIt(page: Page) {
  const today = await todaysGuesswork(page);
  await saveProgressViaApi(page, "word-guess", today.date, { guesses: [today.answer] });
  await page.goto("/word-guess");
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

  await openGuesswork(page);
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

  await openTarget(page);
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
  await saveProgressViaApi(page, "number-cross", yesterday, { moves: solvingMoves(definition) });

  await page.goto(`/number-cross/${yesterday}`);

  await expect(friendRows(page)).toContainText(["Solved · 3 lives left · 1 restart (later)"]);
  const name = friendRows(page).getByText("Alexandria", { exact: true });
  expect(await name.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await theirPhone.close();
});
