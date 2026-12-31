import type { LivesGameLook } from "../../components/LivesGamePage";
import type { GameUi } from "../game-ui";
import { NumberCrossIcon } from "./Icon";

/** Number Cross's theme and icon for shared pages: lime, like the numbers the player places. */
export const numberCrossUi: GameUi = {
  theme: {
    text: "text-lime-800",
    fill: "bg-lime-700 text-white",
    soft: "bg-lime-100 text-lime-900",
  },
  Icon: NumberCrossIcon,
};

/** Number Cross's look on its game page: lime hearts and theme. */
export const numberCrossLook: LivesGameLook = {
  theme: numberCrossUi.theme,
  heartClassName: "fill-lime-700 text-lime-700",
};
