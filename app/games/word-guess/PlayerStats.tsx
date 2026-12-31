import type { PlayerGameStatsOf } from "../../../server/stats/stats";
import { BarChart } from "../../components/BarChart";
import { StatTiles } from "../../components/StatTiles";
import { FEEDBACK_COLOURS } from "./tileStyles";

export function GuessworkPlayerStats({ stats }: { stats: PlayerGameStatsOf<"word-guess"> }) {
  return (
    <>
      <StatTiles
        tiles={[
          ["Wins", stats.wins],
          ["Win %", stats.winPercentage],
          ["Current win streak", stats.currentWinStreak],
          ["Best win streak", stats.bestWinStreak],
        ]}
      />
      <h3 className="mt-4 mb-2 text-sm font-semibold text-stone-700">Guess distribution</h3>
      <BarChart
        label="Guess distribution"
        bars={Object.entries(stats.guessDistribution).map(([guesses, count]) => ({
          label: guesses,
          value: count,
          colour: guesses === "X" ? FEEDBACK_COLOURS.absent : FEEDBACK_COLOURS.correct,
        }))}
      />
    </>
  );
}
