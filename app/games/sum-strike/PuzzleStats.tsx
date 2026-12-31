import type { PuzzleStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function SumStrikePuzzleStats({ stats }: { stats: PuzzleStatsOf<"sum-strike"> }) {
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
}
