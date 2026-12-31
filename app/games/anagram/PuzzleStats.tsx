import { SCORING_MILESTONES } from "../../../games/anagram/milestones";
import type { OutcomeOf } from "../../../games/rules";
import { percentage } from "../../../server/shared/percentage";
import type { PuzzleStatsOf } from "../../../server/stats/stats";
import { BarChart } from "../../components/BarChart";
import { StatTiles } from "../../components/StatTiles";
import { wordsmithUi } from "./ui";

export function WordsmithPuzzleStats({
  stats,
  yourOutcome,
}: {
  stats: PuzzleStatsOf<"anagram">;
  yourOutcome: OutcomeOf<"anagram"> | null;
}) {
  return (
    <>
      <StatTiles
        tiles={[
          ["Players", stats.players],
          ["Done %", percentage(stats.completions, stats.players)],
          ["Average score", stats.averageScore],
          ["Average words", stats.averageWords],
        ]}
      />
      <h3 className="mt-4 mb-2 text-sm font-semibold text-stone-700">Players reaching each milestone (%)</h3>
      <BarChart
        label="Players reaching each milestone"
        max={100}
        yoursColour={wordsmithUi.theme.fill}
        bars={SCORING_MILESTONES.map((milestone) => ({
          label: milestone.name,
          value: stats.shareReachingMilestone[milestone.id],
          colour: wordsmithUi.theme.soft,
          yours: milestone.id === yourOutcome?.milestone,
        }))}
      />
    </>
  );
}
