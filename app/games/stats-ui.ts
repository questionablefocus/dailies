import type { GameSlug } from "../../games/catalog";
import { WordsmithPlayerStats } from "./anagram/PlayerStats";
import type { PlayerStatsDetail } from "./game-ui";
import { NumberCrossPlayerStats } from "./number-cross/PlayerStats";
import { SudokuPlayerStats } from "./sudoku/PlayerStats";
import { SumStrikePlayerStats } from "./sum-strike/PlayerStats";
import { TargetPlayerStats } from "./target/PlayerStats";
import { GuessworkPlayerStats } from "./word-guess/PlayerStats";

/** Each game's player stats panel, imported only by `/stats` so Home, Archive and game pages never carry it. */
export const playerStatsDetails: { [G in GameSlug]: PlayerStatsDetail<G> } = {
  "word-guess": GuessworkPlayerStats,
  anagram: WordsmithPlayerStats,
  target: TargetPlayerStats,
  "sum-strike": SumStrikePlayerStats,
  sudoku: SudokuPlayerStats,
  "number-cross": NumberCrossPlayerStats,
};
