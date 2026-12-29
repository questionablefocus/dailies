import { livesLeft } from "../../../games/sum-strike/board";
import { isMistakeFree } from "../../../games/sum-strike/outcome";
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
    const { outcome } = play;
    const lives = `${pluralise(livesLeft(outcome.mistakes), "life", "lives")} left`;
    const restarted = outcome.restarts > 0 ? ` · ${pluralise(outcome.restarts, "restart")}` : "";
    if (outcome.solved) {
      return { state: "done", detail: `Solved · ${isMistakeFree(outcome) ? "No mistakes" : lives}${restarted}` };
    }
    return {
      state: "in-progress",
      detail: `${livesLeft(outcome.mistakes) === 0 ? "Out of lives" : lives}${restarted}`,
    };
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
