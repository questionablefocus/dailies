import { findMilestone, SCORING_MILESTONES } from "../../../games/anagram/milestones";
import { isDone } from "../../../games/anagram/outcome";
import { GOAL_WORD_COUNT } from "../../../games/anagram/puzzle";
import { percentage } from "../../../server/shared/percentage";
import { BarChart } from "../../components/BarChart";
import { pluralise } from "../../components/numbers";
import { StatTiles } from "../../components/StatTiles";
import type { GameTheme, GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";
import { WordsmithRules } from "./Rules";

const theme: GameTheme = {
  accent: "border-t-teal-700",
  text: "text-teal-800",
  fill: "bg-teal-700 text-white",
  soft: "bg-teal-100 text-teal-900",
};

/** Wordsmith's UI for pages outside the game: teal, like its letter tiles. */
export const wordsmithUi: GameUi<"anagram"> = {
  theme,

  Rules: WordsmithRules,

  describePlay(play) {
    if (!play) return NOT_STARTED;
    const { milestone, words, goalWordsFound } = play.outcome;
    const reached = `${findMilestone(milestone).name} · ${pluralise(words, "word")}`;
    if (isDone(play.outcome)) return { state: "done", detail: reached };
    return { state: "in-progress", detail: `${goalWordsFound} of ${GOAL_WORD_COUNT} goal words · ${reached}` };
  },

  PuzzleStatsDetail({ stats, yourOutcome }) {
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
          yoursColour={theme.fill}
          bars={SCORING_MILESTONES.map((milestone) => ({
            label: milestone.name,
            value: stats.shareReachingMilestone[milestone.id],
            colour: theme.soft,
            yours: milestone.id === yourOutcome?.milestone,
          }))}
        />
      </>
    );
  },

  PlayerStatsDetail({ stats }) {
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
            colour: theme.fill,
          }))}
        />
      </>
    );
  },
};
