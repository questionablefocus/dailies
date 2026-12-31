import type { PuzzleStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function SudokuPuzzleStats({ stats }: { stats: PuzzleStatsOf<"sudoku"> }) {
  return (
    <StatTiles
      tiles={[
        ["Players", stats.players],
        ["Solve %", stats.solveRate],
      ]}
    />
  );
}
