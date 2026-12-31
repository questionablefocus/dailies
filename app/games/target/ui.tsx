import type { GameUi } from "../game-ui";
import { TargetIcon } from "./Icon";

/** Target's theme and icon for shared pages: indigo. */
export const targetUi: GameUi = {
  theme: {
    text: "text-indigo-800",
    fill: "bg-indigo-700 text-white",
    soft: "bg-indigo-100 text-indigo-900",
  },
  Icon: TargetIcon,
};
