import type { PlayerGameStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function TargetPlayerStats({ stats }: { stats: PlayerGameStatsOf<"target"> }) {
  return (
    <StatTiles
      tiles={[
        ["Solved", stats.solved],
        ["Solve %", stats.solveRate],
        ["On par", stats.onPar],
      ]}
    />
  );
}
