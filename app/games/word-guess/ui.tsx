import { MAX_GUESSES } from "../../../games/word-guess/puzzle";
import { BarChart } from "../../components/BarChart";
import { StatTiles } from "../../components/StatTiles";
import type { GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";
import { GuessworkRules } from "./Rules";
import { FEEDBACK_COLOURS } from "./tileStyles";

const OTHER_PLAYERS_BAR = "bg-slate-200 text-slate-900";

/** Guesswork's UI for pages outside the game: green, yellow and slate, like its board. */
export const guessworkUi: GameUi<"word-guess"> = {
  theme: {
    accent: "border-t-green-700",
    text: "text-green-800",
    fill: "bg-green-700 text-white",
    soft: "bg-yellow-100 text-yellow-900",
  },

  Rules: GuessworkRules,

  describePlay(play) {
    if (!play) return NOT_STARTED;
    const { solved, guesses } = play.outcome;
    if (play.status === "in_progress") return { state: "in-progress", detail: `${guesses} of ${MAX_GUESSES} guesses` };
    return { state: "done", detail: solved ? `Solved in ${guesses}` : "Missed it" };
  },

  PuzzleStatsDetail({ stats, yourOutcome }) {
    const yourBucket = yourOutcome.solved ? String(yourOutcome.guesses) : "X";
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
          bars={Object.entries(stats.guessDistributionShare).map(([guesses, share]) => {
            const isYours = guesses === yourBucket;
            return {
              label: isYours ? `${guesses} · you` : guesses,
              value: share,
              colour: isYours ? FEEDBACK_COLOURS.correct : OTHER_PLAYERS_BAR,
            };
          })}
        />
      </>
    );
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
