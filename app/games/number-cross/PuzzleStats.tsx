import type { PuzzleStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function NumberCrossPuzzleStats({ stats }: { stats: PuzzleStatsOf<"number-cross"> }) {
  return (
    <StatTiles
      tiles={[
        ["Players", stats.players],
        ["Solve %", stats.solveRate],
        ["No mistakes %", stats.shareMistakeFree],
      ]}
    />
  );
}
