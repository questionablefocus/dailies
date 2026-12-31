import type { GameUi } from "../game-ui";
import { SudokuIcon } from "./Icon";

/** Sudoku's theme and icon for shared pages: sky blue, like the player's digits. */
export const sudokuUi: GameUi = {
  theme: {
    text: "text-sky-800",
    fill: "bg-sky-700 text-white",
    soft: "bg-sky-100 text-sky-900",
  },
  Icon: SudokuIcon,
};
