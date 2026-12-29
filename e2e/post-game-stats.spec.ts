import { expect, type Page, test } from "@playwright/test";

import type { GameSlug } from "../games/catalog";
import { todaysDate } from "./support/daily-puzzle";
import { guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { enterWord, feedback, openWordsmith, wordsmithPuzzle, wordsThatCountForTheStreak } from "./support/wordsmith";

const howEveryoneDid = (page: Page) => page.getByRole("region", { name: "How everyone did" });

/** The number next to a label in the panel: a headline tile (such as "Players") or a bar (such as "2 · you"). */
async function valueFor(page: Page, label: string | RegExp): Promise<number> {
  const labelled = howEveryoneDid(page)
    .locator("dl > div")
    .filter({ has: page.getByText(label, { exact: true }) });
  return Number((await labelled.locator("dd").textContent())?.replaceAll(",", ""));
}

/** How many players the server counts for today's puzzle right now, as this player sees it. */
async function playersSoFar(page: Page, game: GameSlug): Promise<number> {
  const date = await todaysDate(page, game);
  const response = await page.request.get(`/api/v1/games/${game}/puzzles/${date}/stats`);
  return (await response.json()).stats.players;
}

test("after finishing Guesswork, the player sees how everyone did, with their own result counted", async ({ page }) => {
  await openGuesswork(page);
  const { answer, wrongGuesses } = await todaysGuesswork(page);
  const playersBefore = await playersSoFar(page, "word-guess");

  await guess(page, wrongGuesses[0]!);
  await expect(howEveryoneDid(page)).toHaveCount(0);
  await guess(page, answer);

  await expect(howEveryoneDid(page).getByText("2 · you")).toBeVisible();
  expect(await valueFor(page, "Players")).toBeGreaterThan(playersBefore);
  // The player's own result is counted, so their bar can't be empty.
  expect(await valueFor(page, "2 · you")).toBeGreaterThan(0);
});

test("once Wordsmith reaches Getting going, the player sees how everyone did, with their milestone counted", async ({
  page,
}) => {
  await openWordsmith(page);
  const { definition } = await wordsmithPuzzle(page, await todaysDate(page, "anagram"));
  const words = wordsThatCountForTheStreak(definition);
  const playersBefore = await playersSoFar(page, "anagram");

  for (const word of words.slice(0, -1)) {
    // oxlint-disable-next-line no-await-in-loop -- words are found one after another
    await enterWord(page, word);
  }
  await expect(feedback(page)).toContainText("+");
  await expect(howEveryoneDid(page)).toHaveCount(0);
  await enterWord(page, words.at(-1)!);

  await expect(howEveryoneDid(page).getByText(/ · you$/)).toBeVisible();
  expect(await valueFor(page, "Players")).toBeGreaterThan(playersBefore);
  // The player's own milestone is counted, so its bar can't be empty.
  expect(await valueFor(page, / · you$/)).toBeGreaterThan(0);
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
  await expect(howEveryoneDid(page).getByText("1 · you")).toBeVisible();
});
