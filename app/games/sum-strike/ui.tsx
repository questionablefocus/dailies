import { LIVES } from "../../../games/sum-strike/board";
import { pluralise } from "../../components/numbers";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";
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

  describePlay(play) {
    if (!play) return NOT_STARTED;
    const { solved, mistakes, restarts } = play.outcome;
    const restarted = restarts > 0 ? ` · ${pluralise(restarts, "restart")}` : "";
    if (solved) {
      const lives = mistakes === 0 ? "No mistakes" : `${pluralise(LIVES - mistakes, "life", "lives")} left`;
      return { state: "done", detail: `Solved · ${lives}${restarted}` };
    }
    const lives = mistakes === LIVES ? "Out of lives" : `${pluralise(LIVES - mistakes, "life", "lives")} left`;
    return { state: "in-progress", detail: `${lives}${restarted}` };
  },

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
