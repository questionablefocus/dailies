import { DIFFICULTIES } from "../../../games/sudoku/puzzle";
import { difficultyName } from "../../../games/sudoku/share";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { SudokuIcon } from "./Icon";
import { SudokuRules } from "./Rules";

/** Sudoku's UI for pages outside the game: sky blue, like the player's digits. */
export const sudokuUi: GameUi<"sudoku"> = {
  theme: {
    text: "text-sky-800",
    fill: "bg-sky-700 text-white",
    soft: "bg-sky-100 text-sky-900",
  },

  Icon: SudokuIcon,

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
    // A difficulty the player hasn't started yet has no solve rate, so it gets no tile.
    const byDifficulty = DIFFICULTIES.flatMap((difficulty) => {
      const solveRate = stats.solveRateByDifficulty[difficulty];
      return solveRate === null ? [] : [[`${difficultyName(difficulty)} solve %`, solveRate] as const];
    });
    return <StatTiles tiles={[["Solved", stats.solved], ["Solve %", stats.solveRate], ...byDifficulty]} />;
  },
};
