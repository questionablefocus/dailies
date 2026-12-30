import { isOnPar } from "../../../games/target/outcome";
import { pluralise } from "../../components/numbers";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";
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

  describePlay(play) {
    if (!play) return NOT_STARTED;
    const { outcome } = play;
    // Only a solve is saved now: an unsolved play was saved before banking was removed.
    if (!outcome.solved) return { state: "in-progress", detail: "Not solved yet" };
    return {
      state: "done",
      detail: `Solved · ${isOnPar(outcome) ? "On par" : pluralise(outcome.numbersUsed, "number")}`,
    };
  },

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
