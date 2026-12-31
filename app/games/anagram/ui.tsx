import type { GameUi } from "../game-ui";
import { WordsmithIcon } from "./Icon";

/** Wordsmith's theme and icon for shared pages: teal, like its letter tiles. */
export const wordsmithUi: GameUi = {
  theme: {
    text: "text-teal-800",
    fill: "bg-teal-700 text-white",
    soft: "bg-teal-100 text-teal-900",
  },
  Icon: WordsmithIcon,
};
