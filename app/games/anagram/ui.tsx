import { findMilestone, SCORING_MILESTONES } from "../../../games/anagram/milestones";
import { foundEveryWord } from "../../../games/anagram/outcome";
import { BarChart } from "../../components/BarChart";
import { pluralise } from "../../components/numbers";
import { StatTiles } from "../../components/StatTiles";
import type { GameTheme, GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";
import { WordsmithHowToPlay } from "./HowToPlay";

const theme: GameTheme = {
  accent: "border-t-teal-700",
  text: "text-teal-800",
  fill: "bg-teal-700 text-white",
  soft: "bg-teal-100 text-teal-900",
};

/** Wordsmith's UI for pages outside the game: teal, like its letter tiles. */
export const wordsmithUi: GameUi<"anagram"> = {
  theme,

  HowToPlay: WordsmithHowToPlay,

  describePlay(play) {
    if (!play) return NOT_STARTED;
    const { milestone, words } = play.outcome;
    const detail = `${findMilestone(milestone).name} · ${pluralise(words, "word")}`;
    return { state: foundEveryWord(play.outcome) ? "done" : "in-progress", detail };
  },

  PlayerStatsDetail({ stats }) {
    return (
      <>
        <StatTiles
          tiles={[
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
