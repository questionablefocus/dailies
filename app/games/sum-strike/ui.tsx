import type { LivesGameLook } from "../../components/LivesGamePage";
import type { GameUi } from "../game-ui";
import { SumStrikeIcon } from "./Icon";

/** Sum Strike's theme and icon for shared pages: violet, like its circles. */
export const sumStrikeUi: GameUi = {
  theme: {
    text: "text-violet-800",
    fill: "bg-violet-700 text-white",
    soft: "bg-violet-100 text-violet-900",
  },
  Icon: SumStrikeIcon,
};

/** Sum Strike's look on its game page: violet hearts and theme. */
export const sumStrikeLook: LivesGameLook = {
  theme: sumStrikeUi.theme,
  heartClassName: "fill-violet-700 text-violet-700",
};
