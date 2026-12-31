import { expect } from "@playwright/test";

import { difficultyName } from "../games/sudoku/share";
import type { SumStrikePuzzle } from "../games/sum-strike/puzzle";
import type { PublicTargetPuzzle } from "../games/target/puzzle";
import { puzzleFor, saveProgressViaApi, todaysDate } from "./support/daily-puzzle";
import { expectGuessInRow, guess, openGuesswork, todaysGuesswork } from "./support/guesswork";
import { solvingMoves as sudokuSolvingMoves, sudokuPuzzle } from "./support/sudoku";
import { cellsOf } from "./support/sum-strike";
import { withParSolution } from "./support/target";
import { test } from "./support/test";

test("a player goes from the home page to a game, then to their stats", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: /Wordsmith/ }).click();
  await expect(page).toHaveURL("/anagram");
  await expect(page.getByRole("heading", { level: 1, name: "Wordsmith" })).toBeVisible();

  await page.getByRole("link", { name: "Stats" }).click();

  await expect(page).toHaveURL("/stats");
  await expect(page.getByRole("heading", { level: 1, name: "Your stats" })).toBeVisible();
  await expect(page.getByText("No stats yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Play Guesswork" })).toBeVisible();
});

test("a move made just before going to the stats page is counted there", async ({ page }) => {
  await openGuesswork(page);
  const [wrongGuess] = (await todaysGuesswork(page)).wrongGuesses;
  await guess(page, wrongGuess!);
  await expectGuessInRow(page, 1, wrongGuess!);

  await page.getByRole("link", { name: "Stats" }).click();

  const guesswork = page.getByRole("region", { name: "Guesswork" });
  await expect(guesswork).not.toContainText("You haven't played Guesswork yet");
  await expect(guesswork).toContainText("Played");
});

test("shows populated stats for Target, Sum Strike and Sudoku once played", async ({ page }) => {
  const date = await todaysDate(page, "target");
  const targetDef = withParSolution((await puzzleFor<PublicTargetPuzzle>(page, "target", date)).definition);
  const sumStrikeDef = (await puzzleFor<SumStrikePuzzle>(page, "sum-strike", date)).definition;
  const sudoku = await sudokuPuzzle(page, date);

  await Promise.all([
    saveProgressViaApi(page, "target", date, { started: true, steps: targetDef.solution }),
    saveProgressViaApi(page, "sum-strike", date, {
      moves: cellsOf(sumStrikeDef).struck.map((cell) => ({ action: "strike", cell })),
    }),
    saveProgressViaApi(page, "sudoku", date, { moves: sudokuSolvingMoves(sudoku) }),
  ]);

  await page.goto("/stats");

  const targetSection = page.getByRole("region", { name: "Target" });
  await expect(targetSection).toContainText("Solved");
  await expect(targetSection).toContainText("On par");
  await expect(targetSection).toContainText("100");

  const sumStrikeSection = page.getByRole("region", { name: "Sum Strike" });
  await expect(sumStrikeSection).toContainText("Solved");
  await expect(sumStrikeSection).toContainText("No mistakes");
  await expect(sumStrikeSection).toContainText("Average restarts");

  const sudokuSection = page.getByRole("region", { name: "Sudoku" });
  await expect(sudokuSection).toContainText("Solved");
  await expect(sudokuSection).toContainText(`${difficultyName(sudoku.definition.difficulty)} solve %`);
});
