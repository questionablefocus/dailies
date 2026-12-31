import type { OutcomeOf } from "../../../games/rules";
import type { PuzzleStatsOf } from "../../../server/stats/stats";
import { BarChart } from "../../components/BarChart";
import { StatTiles } from "../../components/StatTiles";
import { FEEDBACK_COLOURS } from "./tileStyles";

const OTHER_PLAYERS_BAR = "bg-slate-200 text-slate-900";

export function GuessworkPuzzleStats({
  stats,
  yourOutcome,
}: {
  stats: PuzzleStatsOf<"word-guess">;
  yourOutcome: OutcomeOf<"word-guess"> | null;
}) {
  const yourBucket = yourOutcome && (yourOutcome.solved ? String(yourOutcome.guesses) : "X");
  return (
    <>
      <StatTiles
        tiles={[
          ["Players", stats.players],
          ["Solved %", stats.solveRate],
        ]}
      />
      <h3 className="mt-4 mb-2 text-sm font-semibold text-stone-700">Guesses taken (% of finished players)</h3>
      <BarChart
        label="Everyone's guesses taken"
        max={100}
        yoursColour={FEEDBACK_COLOURS.correct}
        bars={Object.entries(stats.guessDistributionShare).map(([guesses, share]) => ({
          label: guesses,
          value: share,
          colour: OTHER_PLAYERS_BAR,
          yours: guesses === yourBucket,
        }))}
      />
    </>
  );
}
