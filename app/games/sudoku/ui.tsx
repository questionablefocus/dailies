import { DIFFICULTIES } from "../../../games/sudoku/puzzle";
import { difficultyName } from "../../../games/sudoku/share";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { SudokuRules } from "./Rules";

/** Sudoku's UI for pages outside the game: sky blue, like the player's digits. */
export const sudokuUi: GameUi<"sudoku"> = {
  theme: {
    accent: "border-t-sky-700",
    text: "text-sky-800",
    fill: "bg-sky-700 text-white",
    soft: "bg-sky-100 text-sky-900",
  },

  Rules: SudokuRules,

  PuzzleStatsDetail({ stats }) {
    return (
      <StatTiles
        tiles={[
          ["Players", stats.players],
          ["Solve %", stats.solveRate],
        ]}
      />
    );
  },

  PlayerStatsDetail({ stats }) {
    return (
      <StatTiles
        tiles={[
          ["Solved", stats.solved],
          ["Solve %", stats.solveRate],
          ...DIFFICULTIES.map(
            (difficulty) => [`${difficultyName(difficulty)} solve %`, stats.solveRateByDifficulty[difficulty]] as const,
          ),
        ]}
      />
    );
  },
};
