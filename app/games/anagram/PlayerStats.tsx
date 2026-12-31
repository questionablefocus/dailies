import { SCORING_MILESTONES } from "../../../games/anagram/milestones";
import type { PlayerGameStatsOf } from "../../../server/stats/stats";
import { BarChart } from "../../components/BarChart";
import { StatTiles } from "../../components/StatTiles";
import { wordsmithUi } from "./ui";

export function WordsmithPlayerStats({ stats }: { stats: PlayerGameStatsOf<"anagram"> }) {
  return (
    <>
      <StatTiles
        tiles={[
          ["Puzzles done", stats.puzzlesDone],
          ["Words found", stats.totalWordsFound],
          ["Pangrams", stats.pangramsFound],
          ["Best score", stats.bestScore],
        ]}
      />
      <h3 className="mt-4 mb-2 text-sm font-semibold text-stone-700">Puzzles reaching each milestone</h3>
      <BarChart
        label="Puzzles reaching each milestone"
        max={stats.puzzlesPlayed}
        bars={SCORING_MILESTONES.map((milestone) => ({
          label: milestone.name,
          value: stats.puzzlesReachingMilestone[milestone.id],
          colour: wordsmithUi.theme.fill,
        }))}
      />
    </>
  );
}
