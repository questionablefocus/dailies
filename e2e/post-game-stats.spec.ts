import { expect, type Page } from "@playwright/test";

import { findMilestone } from "../games/anagram/milestones";
import { outcomeOf } from "../games/anagram/outcome";
import type { SumStrikePuzzle } from "../games/sum-strike/puzzle";
import type { PublicTargetPuzzle } from "../games/target/puzzle";
import { adjacentLiveDays, advanceOvernight, puzzleFor, shortDate, todaysDate } from "./support/daily-puzzle";
import { guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { howToPlaySeen } from "./support/how-to-play";
import {
  enter,
  openSudoku,
  playElsewhereAndReload,
  solvingMoves as sudokuSolvingMoves,
  sudokuPuzzle,
} from "./support/sudoku";
import { cellsOf, openSumStrike, tapCells } from "./support/sum-strike";
import { openTarget, playSteps, withParSolution } from "./support/target";
import { test } from "./support/test";
import { enterWord, openWordsmith, wordsmithPuzzle, wordsThatCountForTheStreak } from "./support/wordsmith";

const howEveryoneDid = (page: Page) => page.getByRole("region", { name: "How everyone did" });
/** The bar the panel marks as the player's own, by its label. */
const yourBar = (page: Page, label: string) => howEveryoneDid(page).getByText(`${label} · you`, { exact: true });

const PUZZLE_STATS = "**/puzzles/*/stats";
const isPuzzleStats = (url: string) => /\/puzzles\/[^/]+\/stats$/.test(url);

/** Records each stats answer the page gets from the server, to check the player's own outcome in it. */
async function recordStatsAnswers(page: Page) {
  const answers: { yourOutcome: unknown }[] = [];
  await page.route(PUZZLE_STATS, async (route) => {
    const response = await route.fetch();
    const answer = await response.json();
    answers.push(answer);
    return route.fulfill({ response, json: answer });
  });
  return answers;
}

/** A promise that resolves once `open` is called. */
function gate() {
  let open: (() => void) | undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open?.() };
}

test("after finishing Guesswork, the player's result is picked out as the server returned it", async ({ page }) => {
  const answers = await recordStatsAnswers(page);
  await openGuesswork(page);
  const { answer, wrongGuesses } = await todaysGuesswork(page);
  await guess(page, wrongGuesses[0]!);
  await expect(howEveryoneDid(page)).toHaveCount(0);

  await guess(page, answer);

  await expect(yourBar(page, "2")).toBeVisible();
  expect(answers.at(-1)?.yourOutcome).toEqual({ solved: true, guesses: 2 });
});

test("the panel waits for the final save before asking for the stats", async ({ page }) => {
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
  const answers = await recordStatsAnswers(page);
  await openWordsmith(page);
  const { definition } = await wordsmithPuzzle(page, await todaysDate(page, "anagram"));
  const words = wordsThatCountForTheStreak(definition);
  for (const word of words.slice(0, -1)) {
    // oxlint-disable-next-line no-await-in-loop -- words are found one after another
    await enterWord(page, word);
  }
  await expect(howEveryoneDid(page)).toHaveCount(0);

  await enterWord(page, words.at(-1)!);

  const yourMilestone = outcomeOf(definition, { foundWords: words, bonusWords: [] }).milestone;
  await expect(yourBar(page, findMilestone(yourMilestone).name)).toBeVisible();
  expect(answers.at(-1)?.yourOutcome).toMatchObject({ milestone: yourMilestone, words: words.length });
});

test("after solving Target, how everyone did appears with players, solve % and on par %", async ({ page }) => {
  const answers = await recordStatsAnswers(page);
  await openTarget(page);
  const date = await todaysDate(page, "target");
  const puzzle = withParSolution((await puzzleFor<PublicTargetPuzzle>(page, "target", date)).definition);
  await expect(howEveryoneDid(page)).toHaveCount(0);

  await playSteps(page, puzzle, puzzle.solution);

  await expect(howEveryoneDid(page)).toContainText("Players");
  await expect(howEveryoneDid(page)).toContainText("Solve %");
  await expect(howEveryoneDid(page)).toContainText("On par %");
  expect(answers.at(-1)?.yourOutcome).toMatchObject({ solved: true, numbersUsed: puzzle.par, par: puzzle.par });
});

test("after solving Sum Strike, how everyone did appears with players, solve % and no mistakes %", async ({ page }) => {
  const answers = await recordStatsAnswers(page);
  await openSumStrike(page);
  const date = await todaysDate(page, "sum-strike");
  const puzzle = (await puzzleFor<SumStrikePuzzle>(page, "sum-strike", date)).definition;
  await expect(howEveryoneDid(page)).toHaveCount(0);

  await tapCells(page, cellsOf(puzzle).struck);

  await expect(howEveryoneDid(page)).toContainText("Players");
  await expect(howEveryoneDid(page)).toContainText("Solve %");
  await expect(howEveryoneDid(page)).toContainText("No mistakes %");
  expect(answers.at(-1)?.yourOutcome).toMatchObject({ solved: true, mistakes: 0, restarts: 0 });
});

test("after solving Sudoku, how everyone did appears with players and solve %", async ({ page }) => {
  const answers = await recordStatsAnswers(page);
  await openSudoku(page);
  const date = await todaysDate(page, "sudoku");
  const today = await sudokuPuzzle(page, date);
  const moves = sudokuSolvingMoves(today);
  await playElsewhereAndReload(page, today, moves.slice(0, -1));
  await expect(howEveryoneDid(page)).toHaveCount(0);

  const last = moves.at(-1)!;
  await enter(page, last.cell, last.digit);

  await expect(howEveryoneDid(page)).toContainText("Players");
  await expect(howEveryoneDid(page)).toContainText("Solve %");
  expect(answers.at(-1)?.yourOutcome).toMatchObject({ solved: true, difficulty: today.definition.difficulty });
});

test("when the page moves on to a new day's puzzle, the panel goes with the old one", async ({
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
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
    await openGuesswork(page);
    const { answer } = await todaysGuesswork(page);
    await guess(page, answer);
    await expect(howEveryoneDid(page)).toBeVisible();

    await advanceOvernight(context, page, baseURL!, nextDayZone, nextDay);

    await expect(page.getByRole("heading", { level: 1 })).toContainText(`· ${shortDate(nextDay)}`);
    await expect(howEveryoneDid(page)).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("if how everyone did can't be loaded, the panel says so and can try again", async ({ page }) => {
  let failing = true;
  await page.route(PUZZLE_STATS, async (route) => {
    if (failing) return route.fulfill({ status: 500 });
    return route.continue();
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
  await page.clock.install();
  let asks = 0;
  await page.route(PUZZLE_STATS, async (route) => {
    asks += 1;
    if (asks === 1) {
      return route.fulfill({ status: 429, headers: { "Retry-After": "10" }, json: { error: "rate_limited" } });
    }
    return route.continue();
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
  await page.clock.install();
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
