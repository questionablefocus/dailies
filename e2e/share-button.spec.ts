import { expect, type Page } from "@playwright/test";

import { goalWordsOf } from "../games/anagram/goal-words";
import { games, type GameSlug } from "../games/catalog";
import type { ProgressOf, PublicPuzzleOf } from "../games/rules";
import { countSolutions } from "../generator/sudoku/count-solutions";
import { solveTarget } from "../generator/target/solver";
import { expectShareButtonCentred, puzzleFor, saveProgressViaApi, todaysDate } from "./support/daily-puzzle";
import { solvingMoves } from "./support/number-cross";
import { abortWebShare, clipboardWriteCount, copyInsteadOfSharing, failClipboardWrite } from "./support/share";
import { emptyCells } from "./support/sudoku";
import { cellsOf } from "./support/sum-strike";
import { test } from "./support/test";

/** Progress that finishes each game's puzzle, worked out from the puzzle as players get it. */
const finishingProgress: { [G in GameSlug]: (puzzle: PublicPuzzleOf<G>) => ProgressOf<G> } = {
  "word-guess": (puzzle) => ({ guesses: [puzzle.answer] }),
  anagram: (puzzle) => ({ foundWords: [...goalWordsOf(puzzle)], bonusWords: [] }),
  target: (puzzle) => {
    const solved = solveTarget(puzzle.numbers, puzzle.target);
    if (!solved) throw new Error(`Today's Target puzzle can't make ${puzzle.target}`);
    return { started: true, steps: solved.solution };
  },
  "sum-strike": (puzzle) => ({
    moves: cellsOf(puzzle).struck.map((cell) => ({ action: "strike", cell })),
  }),
  sudoku: (puzzle) => {
    const { first: solution } = countSolutions(puzzle.givens);
    if (!solution) throw new Error("Today's Sudoku has no solution");
    return { moves: emptyCells(puzzle).map((cell) => ({ action: "place", cell, digit: Number(solution[cell]) })) };
  },
  "number-cross": (puzzle) => ({ moves: solvingMoves(puzzle) }),
};

/** Finishes the game's puzzle for a date through the API, as another tab or device would. */
async function finishThroughTheApi<G extends GameSlug>(page: Page, game: G, date: string) {
  const { definition } = await puzzleFor<PublicPuzzleOf<G>>(page, game, date);
  const progress = finishingProgress[game](definition);
  await saveProgressViaApi(page, game, date, progress);
}

/** Waits for the finished puzzle page to hydrate (How everyone did fetches stats only after hydration). */
async function openFinishedPuzzle(page: Page, game: GameSlug, date: string) {
  await page.goto(`/${game}/${date}`);
  const howEveryoneDid = page.getByRole("region", { name: "How everyone did" });
  await expect(howEveryoneDid).toBeVisible();
  await expect(howEveryoneDid).toContainText("Players");
}

for (const game of games) {
  test(`Share sits in the middle of a finished ${game.name} puzzle on a phone, and stays there while "Copied" shows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await copyInsteadOfSharing(page);
    const date = await todaysDate(page, game.slug);
    test.skip(date < game.firstPuzzleDate, "There is no puzzle before the first day");
    await finishThroughTheApi(page, game.slug, date);

    await openFinishedPuzzle(page, game.slug, date);
    const share = page.getByRole("button", { name: "Share" });
    await expect(share).toBeVisible();
    await expectShareButtonCentred(page);

    await share.click();
    await expect(page.getByText("Copied", { exact: true })).toBeVisible();
    await expectShareButtonCentred(page);
    await expect(page.getByText("Copied", { exact: true }), "still showing after the check").toBeVisible();
  });
}

test("when the clipboard write fails, Share reports that the result couldn't be copied", async ({ page }) => {
  await failClipboardWrite(page);
  const date = await todaysDate(page, "word-guess");
  await finishThroughTheApi(page, "word-guess", date);

  await openFinishedPuzzle(page, "word-guess", date);
  await page.getByRole("button", { name: "Share" }).click();

  await expect(page.getByText("Couldn't copy your result", { exact: true })).toBeVisible();
});

test("when the player cancels the Web Share sheet (AbortError), Share doesn't fall back to the clipboard", async ({
  page,
}) => {
  await abortWebShare(page);
  const date = await todaysDate(page, "word-guess");
  await finishThroughTheApi(page, "word-guess", date);

  await openFinishedPuzzle(page, "word-guess", date);
  await page.getByRole("button", { name: "Share" }).click();

  await expect(page.getByText("Copied", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Couldn't copy your result", { exact: true })).toHaveCount(0);
  expect(await clipboardWriteCount(page)).toBe(0);
});
