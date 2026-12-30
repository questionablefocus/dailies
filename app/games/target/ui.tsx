import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { TargetRules } from "./Rules";

/** Target's UI for pages outside the game: indigo. */
export const targetUi: GameUi<"target"> = {
  theme: {
    accent: "border-t-indigo-700",
    text: "text-indigo-800",
    fill: "bg-indigo-700 text-white",
    soft: "bg-indigo-100 text-indigo-900",
  },

  Rules: TargetRules,

  PuzzleStatsDetail({ stats }) {
    return (
      <StatTiles
        tiles={[
          ["Players", stats.players],
          ["Solve %", stats.solveRate],
          ["On par %", stats.shareOnPar],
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
          ["On par", stats.onPar],
        ]}
      />
    );
  },
};
