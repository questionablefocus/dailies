import type { GameSlug } from "../../games/catalog";
import { wordsmithUi } from "./anagram/ui";
import type { GameUi } from "./game-ui";
import { numberCrossUi } from "./number-cross/ui";
import { sudokuUi } from "./sudoku/ui";
import { sumStrikeUi } from "./sum-strike/ui";
import { targetUi } from "./target/ui";
import { guessworkUi } from "./word-guess/ui";

/** Every game's UI that shared pages draw on: its theme, how a play is described, its stats and its rules for How to play. */
export const gameUis: { [G in GameSlug]: GameUi<G> } = {
  "word-guess": guessworkUi,
  anagram: wordsmithUi,
  target: targetUi,
  "sum-strike": sumStrikeUi,
  sudoku: sudokuUi,
  "number-cross": numberCrossUi,
};
