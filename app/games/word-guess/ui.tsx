import { hasStarted } from "../../../games/word-guess/game";
import { MAX_GUESSES } from "../../../games/word-guess/puzzle";
import { BarChart } from "../../components/BarChart";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";
import { FEEDBACK_COLOURS } from "./tileStyles";

/** Guesswork's UI for pages outside the game: blue, orange and slate, like its board. */
export const guessworkUi: GameUi<"word-guess"> = {
  theme: {
    accent: "border-t-blue-600",
    text: "text-blue-700",
    fill: "bg-blue-600 text-white",
    soft: "bg-orange-100 text-orange-800",
  },

  describePlay(play) {
    if (!play || !hasStarted(play.outcome)) return NOT_STARTED;
    const { solved, guesses } = play.outcome;
    if (play.status === "in_progress") return { state: "in-progress", detail: `${guesses} of ${MAX_GUESSES} guesses` };
    return { state: "done", detail: solved ? `Solved in ${guesses}` : "Missed it" };
  },

  PlayerStatsDetail({ stats }) {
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
  },
};
