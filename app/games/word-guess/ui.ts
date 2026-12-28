import { MAX_GUESSES } from "../../../games/word-guess/puzzle";
import type { GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";

/** Guesswork's UI for pages outside the game: blue, orange and slate, like its board. */
export const guessworkUi: GameUi<"word-guess"> = {
  theme: {
    accent: "border-t-blue-600",
    text: "text-blue-700",
    fill: "bg-blue-600 text-white",
    soft: "bg-orange-100 text-orange-800",
  },

  describePlay(play) {
    if (!play || play.outcome.guesses === 0) return NOT_STARTED;
    const { solved, guesses } = play.outcome;
    if (play.status === "in_progress") return { state: "in-progress", detail: `${guesses} of ${MAX_GUESSES} guesses` };
    return { state: "done", detail: solved ? `Solved in ${guesses}` : "Missed it" };
  },
};
