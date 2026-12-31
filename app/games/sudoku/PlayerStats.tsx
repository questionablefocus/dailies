import { DIFFICULTIES } from "../../../games/sudoku/puzzle";
import { difficultyName } from "../../../games/sudoku/share";
import type { PlayerGameStatsOf } from "../../../server/stats/stats";
import { StatTiles } from "../../components/StatTiles";

export function SudokuPlayerStats({ stats }: { stats: PlayerGameStatsOf<"sudoku"> }) {
  // A difficulty the player hasn't started yet has no solve rate, so it gets no tile.
  const byDifficulty = DIFFICULTIES.flatMap((difficulty) => {
    const solveRate = stats.solveRateByDifficulty[difficulty];
    return solveRate === null ? [] : [[`${difficultyName(difficulty)} solve %`, solveRate] as const];
  });
  return <StatTiles tiles={[["Solved", stats.solved], ["Solve %", stats.solveRate], ...byDifficulty]} />;
}
