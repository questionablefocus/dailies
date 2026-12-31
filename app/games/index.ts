import type { GameSlug } from "../../games/catalog";
import { wordsmithUi } from "./anagram/ui";
import type { GameUi } from "./game-ui";
import { numberCrossUi } from "./number-cross/ui";
import { sudokuUi } from "./sudoku/ui";
import { sumStrikeUi } from "./sum-strike/ui";
import { targetUi } from "./target/ui";
import { guessworkUi } from "./word-guess/ui";

/** Every game's lightweight chrome (theme and icon) for shared pages: Home, Archive, Stats, and game headers. */
export const gameUis: Record<GameSlug, GameUi> = {
  "word-guess": guessworkUi,
  anagram: wordsmithUi,
  target: targetUi,
  "sum-strike": sumStrikeUi,
  sudoku: sudokuUi,
  "number-cross": numberCrossUi,
};
