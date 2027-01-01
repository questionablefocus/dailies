import { expect, type Page } from "@playwright/test";

import type { PublicTargetPuzzle } from "../games/target/puzzle";
import { progressSaved, puzzleFor, saveProgressViaApi, todaysDate } from "./support/daily-puzzle";
import { startFriendsAs } from "./support/friends";
import { guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { newEmail, signInFromTheHeader } from "./support/signing-in";
import { openTarget, playSteps, withParSolution } from "./support/target";
import { test } from "./support/test";

const friendsPanel = (page: Page) => page.getByRole("region", { name: "Friends" });
const friendRows = (page: Page) => friendsPanel(page).getByRole("listitem");

/** Solves today's Guesswork through the API, as another device would, then opens it (a solved board needs no word list). */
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

test("someone signed in who follows nobody is asked to follow friends, and someone signed out gets no panel", async ({
  browser,
  page,
}) => {
  const signedOut = await browser.newPage();
  const friendsAsked: string[] = [];
  signedOut.on("request", (request) => {
    if (request.url().endsWith("/friends")) friendsAsked.push(request.url());
  });
  await signInFromTheHeader(page, newEmail());
  await solveTodaysGuessworkAndOpenIt(page);
  await solveTodaysGuessworkAndOpenIt(signedOut);

  await expect(friendsPanel(page).getByRole("link", { name: "Follow friends to see how they did" })).toHaveAttribute(
    "href",
    "/friends",
  );
  await expect(signedOut.getByRole("region", { name: "How everyone did" })).toBeVisible();
  await expect(friendsPanel(signedOut)).toBeHidden();
  expect(friendsAsked).toEqual([]);
  await signedOut.close();
});
