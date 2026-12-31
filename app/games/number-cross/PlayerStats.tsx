import { SIZES } from "../../../games/number-cross/puzzle";
import { sizeName } from "../../../games/number-cross/share";
import type { PlayerGameStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function NumberCrossPlayerStats({ stats }: { stats: PlayerGameStatsOf<"number-cross"> }) {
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
}
