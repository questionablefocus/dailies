import type { GameUi } from "../game-ui";
import { GuessworkIcon } from "./Icon";

/** Guesswork's theme and icon for shared pages: green, yellow and slate, like its board. */
export const guessworkUi: GameUi = {
  theme: {
    text: "text-green-800",
    fill: "bg-green-700 text-white",
    soft: "bg-yellow-100 text-yellow-900",
  },
  Icon: GuessworkIcon,
};
