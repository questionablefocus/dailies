import type { LivesGameLook } from "../../components/LivesGamePage";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { SumStrikeIcon } from "./Icon";
import { SumStrikeRules } from "./Rules";

/** Sum Strike's UI for pages outside the game: violet, like its circles. */
export const sumStrikeUi: GameUi<"sum-strike"> = {
  theme: {
    text: "text-violet-800",
    fill: "bg-violet-700 text-white",
    soft: "bg-violet-100 text-violet-900",
  },

  Icon: SumStrikeIcon,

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

/** Sum Strike's look on its game page: violet hearts and a violet result panel. */
export const sumStrikeLook: LivesGameLook = {
  theme: sumStrikeUi.theme,
  heartClassName: "fill-violet-700 text-violet-700",
  resultClassName: "bg-violet-50 text-violet-950",
};
