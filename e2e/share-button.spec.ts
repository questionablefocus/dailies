import { expect, type Page } from "@playwright/test";

import { goalWordsOf } from "../games/anagram/goal-words";
import type { AnagramPuzzle } from "../games/anagram/puzzle";
import { games, type GameSlug } from "../games/catalog";
import type { PublicSudokuPuzzle } from "../games/sudoku/puzzle";
import type { SumStrikePuzzle } from "../games/sum-strike/puzzle";
import type { PublicTargetPuzzle } from "../games/target/puzzle";
import type { WordGuessPuzzle } from "../games/word-guess/puzzle";
import { countSolutions } from "../generator/sudoku/count-solutions";
import { solveTarget } from "../generator/target/solver";
import { expectShareButtonCentred, puzzleFor, todaysDate } from "./support/daily-puzzle";
import { emptyCells } from "./support/sudoku";
import { cellsOf } from "./support/sum-strike";
import { test } from "./support/test";

/** Progress that finishes each game's puzzle, worked out from the puzzle as players get it. */
const finishingProgress = {
  "word-guess": (puzzle: WordGuessPuzzle) => ({ guesses: [puzzle.answer] }),
  anagram: (puzzle: AnagramPuzzle) => ({ foundWords: goalWordsOf(puzzle) }),
  target: (puzzle: PublicTargetPuzzle) => {
    const solved = solveTarget(puzzle.numbers, puzzle.target);
    if (!solved) throw new Error(`Today's Target puzzle can't make ${puzzle.target}`);
    return { started: true, steps: solved.solution };
  },
  "sum-strike": (puzzle: SumStrikePuzzle) => ({
    moves: cellsOf(puzzle).struck.map((cell) => ({ action: "strike", cell })),
  }),
  sudoku: (puzzle: PublicSudokuPuzzle) => {
    const { first: solution } = countSolutions(puzzle.givens);
    if (!solution) throw new Error("Today's Sudoku has no solution");
    return { moves: emptyCells(puzzle).map((cell) => ({ action: "place", cell, digit: Number(solution[cell]) })) };
  },
} satisfies Record<GameSlug, (puzzle: never) => unknown>;

/** Finishes the game's puzzle for a date through the API, as another tab or device would. */
async function finishThroughTheApi(page: Page, game: GameSlug, date: string) {
  const { definition } = await puzzleFor(page, game, date);
  const progress = (finishingProgress[game] as (puzzle: unknown) => unknown)(definition);
  const saved = await page.request.put(`/api/v1/games/${game}/puzzles/${date}/play`, {
    data: { progress, localDate: date },
  });
  expect(saved.ok(), `finishing today's ${game} is saved`).toBe(true);
}

/** Takes the clipboard path, which shows "Copied", whatever the browser's Web Share support. */
async function copyInsteadOfSharing(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => undefined } });
  });
}

for (const game of games) {
  test(`Share sits in the middle of a finished ${game.name} puzzle on a phone, and stays there while "Copied" shows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await copyInsteadOfSharing(page);
    await page.goto("/");
    const date = await todaysDate(page, game.slug);
    test.skip(date < game.firstPuzzleDate, "There is no puzzle before the first day");
    await finishThroughTheApi(page, game.slug, date);

    await page.goto(`/${game.slug}/${date}`);
    const share = page.getByRole("button", { name: "Share" });
    await expect(share).toBeVisible();
    await expectShareButtonCentred(page);

    // Tap again if the page wasn't hydrated yet.
    await expect(async () => {
      await share.click();
      await expect(page.getByText("Copied", { exact: true })).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await expectShareButtonCentred(page);
  });
}
