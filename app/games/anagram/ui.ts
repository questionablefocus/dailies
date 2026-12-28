import { findMilestone } from "../../../games/anagram/milestones";
import { foundEveryWord } from "../../../games/anagram/outcome";
import { pluralise } from "../../components/numbers";
import type { GameUi } from "../game-ui";
import { NOT_STARTED } from "../play-status";

/** Wordsmith's UI for pages outside the game: teal, like its letter tiles. */
export const wordsmithUi: GameUi<"anagram"> = {
  theme: {
    accent: "border-t-teal-700",
    text: "text-teal-800",
    fill: "bg-teal-700 text-white",
    soft: "bg-teal-100 text-teal-900",
  },

  describePlay(play) {
    if (!play || play.outcome.words === 0) return NOT_STARTED;
    const { milestone, words } = play.outcome;
    const detail = `${findMilestone(milestone).name} · ${pluralise(words, "word")}`;
    return { state: foundEveryWord(play.outcome) ? "done" : "in-progress", detail };
  },
};
