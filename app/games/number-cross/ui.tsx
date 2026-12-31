import { SIZES } from "../../../games/number-cross/puzzle";
import { sizeName } from "../../../games/number-cross/share";
import type { LivesGameLook } from "../../components/LivesGamePage";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { NumberCrossIcon } from "./Icon";
import { NumberCrossRules } from "./Rules";

/** Number Cross's UI for pages outside the game: lime, like the numbers the player places. */
export const numberCrossUi: GameUi<"number-cross"> = {
  theme: {
    text: "text-lime-800",
    fill: "bg-lime-700 text-white",
    soft: "bg-lime-100 text-lime-900",
  },

  Icon: NumberCrossIcon,

  Rules: NumberCrossRules,

  PuzzleStatsDetail({ stats }) {
    return (
      <StatTiles
        tiles={[
          ["Players", stats.players],
          ["Solve %", stats.solveRate],
          ["No mistakes %", stats.shareMistakeFree],
        ]}
      />
    );
  },

  PlayerStatsDetail({ stats }) {
    // A size the player hasn't started yet has no solve rate, so it gets no tile.
    const bySize = SIZES.flatMap((size) => {
      const solveRate = stats.solveRateBySize[size];
      return solveRate === null ? [] : [[`${sizeName(size)} solve %`, solveRate] as const];
    });
    return (
      <StatTiles
        tiles={[
          ["Solved", stats.solved],
          ["Solve %", stats.solveRate],
          ...bySize,
          ["No mistakes", stats.mistakeFreeSolves],
        ]}
      />
    );
  },
};

/** Number Cross's look on its game page: lime hearts and a lime result panel. */
export const numberCrossLook: LivesGameLook = {
  theme: numberCrossUi.theme,
  heartClassName: "fill-lime-600 text-lime-700",
  resultClassName: "bg-lime-50 text-lime-950",
};
