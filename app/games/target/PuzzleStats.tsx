import type { PuzzleStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function TargetPuzzleStats({ stats }: { stats: PuzzleStatsOf<"target"> }) {
  return (
    <StatTiles
      tiles={[
        ["Players", stats.players],
        ["Solve %", stats.solveRate],
        ["On par %", stats.shareOnPar],
      ]}
    />
  );
}
