import { lazy } from "react";

import { isOnPar } from "../../../games/target/outcome";
import { pluralise } from "../../components/numbers";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";
import { TargetRules } from "./Rules";

/** Target's UI for pages outside the game: indigo. */
export const targetUi: GameUi<"target"> = {
  Game: lazy(() => import("./TargetGame").then((module) => ({ default: module.TargetGame }))),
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
    if (outcome.solved) {
      const par = isOnPar(outcome) ? "On par" : pluralise(outcome.numbersUsed, "number");
      return { state: "done", detail: `Solved in ${pluralise(outcome.tries, "try", "tries")} · ${par}` };
    }
    if (outcome.revealed) return { state: "done", detail: "Revealed" };
    return { state: "in-progress", detail: `Closest ${outcome.closestAway} away` };
  },

  PuzzleStatsDetail({ stats }) {
    return (
      <StatTiles
        tiles={[
          ["Players", stats.players],
          ["Solve %", stats.solveRate],
          ["Average tries", stats.averageTries],
          ["On par %", stats.shareOnPar],
          ["Revealed %", stats.shareRevealed],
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
          ["Average tries", stats.averageTries],
          ["On par", stats.onPar],
          ["Revealed", stats.revealed],
        ]}
      />
    );
  },
};
