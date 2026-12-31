import { expect } from "@playwright/test";

import { games } from "../games/catalog";
import type { PublicTargetPuzzle } from "../games/target/puzzle";
import { addDays } from "../server/shared/calendar-date";
import {
  longDate,
  puzzleFor,
  saveProgressViaApi,
  shortDate,
  timeZoneOnAnotherDate,
  todaysDate,
} from "./support/daily-puzzle";
import { expectGuessInRow, guessOnceTheWordListLoads, todaysGuesswork } from "./support/guesswork";
import { howToPlaySeen } from "./support/how-to-play";
import { solvingMoves as sudokuSolvingMoves, sudokuPuzzle } from "./support/sudoku";
import { cellsOf } from "./support/sum-strike";
import { withParSolution } from "./support/target";
import { test } from "./support/test";

test("the home page shows today's date once, then a card for each game with its icon, and a card opens its game", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("link", { name: "Dailies" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Dailies: ${longDate(await todaysDate(page, "word-guess"))}`,
  );
  await Promise.all(
    games.map(async (game) => {
      const card = page.getByRole("link", { name: new RegExp(`^${game.name} `) });
      await expect(card.locator('svg[aria-hidden="true"]')).toBeVisible();
    }),
  );
  const guessworkCard = page.getByRole("link", { name: /^Guesswork / });
  await expect(guessworkCard).toHaveAccessibleName("Guesswork Find the hidden five-letter word in six guesses. Play");
  await expect(guessworkCard).not.toContainText("#");

  await guessworkCard.click();

  await expect(page).toHaveURL("/word-guess");
  await expect(page.getByRole("heading", { level: 1, name: "Guesswork" })).toBeVisible();
});

test("the home page lists the last week of each game's puzzles", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 2, name: "Recent puzzles" })).toBeVisible();
  const recentGuesswork = page.getByRole("list", { name: "Recent Guesswork puzzles" }).getByRole("link");
  await expect(recentGuesswork.first()).toHaveAttribute("href", /^\/word-guess\/\d{4}-\d{2}-\d{2}$/);
  await expect(recentGuesswork.first()).toHaveAccessibleName(/^Today, \w{3} \d{1,2} \w{3} Play$/);
  const recentWordsmith = page.getByRole("list", { name: "Recent Wordsmith puzzles" }).getByRole("link");
  await expect(recentWordsmith.first()).toHaveAttribute("href", /^\/anagram\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("link", { name: "Browse the archive" })).toHaveAttribute("href", "/archive");
});

test("Recent puzzles shows In progress and Done status badges for Target, Sum Strike and Sudoku", async ({ page }) => {
  const today = await todaysDate(page, "target");
  const yesterday = addDays(today, -1);
  test.skip(yesterday < games.find((g) => g.slug === "sudoku")!.firstPuzzleDate, "Need yesterday's puzzles");

  const targetYesterday = withParSolution((await puzzleFor<PublicTargetPuzzle>(page, "target", yesterday)).definition);
  const sumStrikeToday = await puzzleFor<Parameters<typeof cellsOf>[0]>(page, "sum-strike", today);
  const sumStrikeYesterday = await puzzleFor<Parameters<typeof cellsOf>[0]>(page, "sum-strike", yesterday);
  const sudokuToday = await sudokuPuzzle(page, today);
  const sudokuYesterday = await sudokuPuzzle(page, yesterday);

  await Promise.all([
    saveProgressViaApi(page, "target", today, { started: true, steps: [] }, today),
    saveProgressViaApi(page, "target", yesterday, { started: true, steps: targetYesterday.solution }, today),
    saveProgressViaApi(
      page,
      "sum-strike",
      today,
      {
        moves: [{ action: "strike", cell: cellsOf(sumStrikeToday.definition).struck[0]! }],
      },
      today,
    ),
    saveProgressViaApi(
      page,
      "sum-strike",
      yesterday,
      {
        moves: cellsOf(sumStrikeYesterday.definition).struck.map((cell) => ({ action: "strike", cell })),
      },
      today,
    ),
    saveProgressViaApi(page, "sudoku", today, { moves: sudokuSolvingMoves(sudokuToday).slice(0, 1) }, today),
    saveProgressViaApi(page, "sudoku", yesterday, { moves: sudokuSolvingMoves(sudokuYesterday) }, today),
  ]);

  await page.goto("/");

  for (const name of ["Target", "Sum Strike", "Sudoku"]) {
    const items = page.getByRole("list", { name: `Recent ${name} puzzles` }).getByRole("link");
    // oxlint-disable-next-line no-await-in-loop -- check each game's recent list cleanly
    await expect(items.nth(0)).toHaveAccessibleName(/ In progress$/);
    // oxlint-disable-next-line no-await-in-loop
    await expect(items.nth(1)).toHaveAccessibleName(/ Done$/);
  }
});

for (const game of games) {
  test(`a recent ${game.name} puzzle opens on its own page`, async ({ page }) => {
    test.skip((await todaysDate(page, game.slug)) < game.firstPuzzleDate, "There is no puzzle before the first day");
    await page.goto("/");
    const oldestRecent = page
      .getByRole("list", { name: `Recent ${game.name} puzzles` })
      .getByRole("link")
      .last();
    await expect(oldestRecent).toHaveAttribute("href", new RegExp(`^/${game.slug}/\\d{4}-\\d{2}-\\d{2}$`));
    const date = (await oldestRecent.getAttribute("href"))!.split("/").at(-1)!;

    await oldestRecent.click();

    await expect(page).toHaveURL(`/${game.slug}/${date}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${game.name} · ${shortDate(date)}`);
  });
}

test("on a first visit, the home page follows the player's own date once the browser has told the server its time zone", async ({
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  const { timeZone, localDate } = timeZoneOnAnotherDate();
  const context = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    timezoneId: timeZone,
    storageState: howToPlaySeen(baseURL!),
  });
  try {
    const page = await context.newPage();

    await page.goto("/");

    const newestRecentGuesswork = page
      .getByRole("list", { name: "Recent Guesswork puzzles" })
      .getByRole("link")
      .first();
    await expect(newestRecentGuesswork).toHaveAttribute("href", `/word-guess/${localDate}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Dailies: ${longDate(localDate)}`);
  } finally {
    await context.close();
  }
});

test("a move made just before going back to the home page shows there as in progress", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => "__reactRouterDataRouter" in window);
  await page.getByRole("link", { name: /^Guesswork / }).click();
  const [wrongGuess] = (await todaysGuesswork(page)).wrongGuesses;

  await guessOnceTheWordListLoads(page, wrongGuess!);
  await expectGuessInRow(page, 1, wrongGuess!);
  await page.getByRole("link", { name: "Dailies" }).click();

  await expect(page.getByRole("link", { name: /^Guesswork / })).toHaveAccessibleName(/ In progress$/);
});
