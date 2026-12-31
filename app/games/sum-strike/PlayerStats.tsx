import type { PlayerGameStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function SumStrikePlayerStats({ stats }: { stats: PlayerGameStatsOf<"sum-strike"> }) {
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
}
