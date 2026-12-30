import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { SumStrikeRules } from "./Rules";

/** Strikeout's UI for pages outside the game: rose, like its circles. */
export const sumStrikeUi: GameUi<"sum-strike"> = {
  theme: {
    accent: "border-t-rose-700",
    text: "text-rose-800",
    fill: "bg-rose-700 text-white",
    soft: "bg-rose-100 text-rose-900",
  },

  Rules: SumStrikeRules,

  PuzzleStatsDetail({ stats }) {
    return (
      <StatTiles
        tiles={[
          ["Players", stats.players],
          ["Solve %", stats.solveRate],
          ["No mistakes %", stats.shareMistakeFree],
          ["Average restarts", stats.averageRestarts],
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
          ["No mistakes", stats.mistakeFreeSolves],
          ["Average restarts", stats.averageRestarts],
        ]}
      />
    );
  },
};
