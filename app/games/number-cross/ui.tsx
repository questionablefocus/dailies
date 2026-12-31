import { SIZES } from "../../../games/number-cross/puzzle";
import { sizeName } from "../../../games/number-cross/share";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { NumberCrossIcon } from "./Icon";
import { NumberCrossRules } from "./Rules";

/** The hearts for lives left, in Number Cross's orange. */
export const numberCrossHearts = "fill-orange-600 text-orange-700";

/** Number Cross's UI for pages outside the game: orange, like the numbers the player places. */
export const numberCrossUi: GameUi<"number-cross"> = {
  theme: {
    text: "text-orange-800",
    fill: "bg-orange-700 text-white",
    soft: "bg-orange-100 text-orange-900",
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
