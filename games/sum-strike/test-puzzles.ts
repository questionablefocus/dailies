import type { Move } from "./board";
import type { Cell, SumStrikePuzzle } from "./puzzle";

/** The cells struck out in `strikePuzzle`'s solution: 13 of the 49. */
export const STRUCK_CELLS: readonly Cell[] = [
  [0, 1],
  [0, 5],
  [1, 2],
  [1, 6],
  [2, 0],
  [2, 3],
  [3, 4],
  [4, 1],
  [4, 6],
  [5, 2],
  [5, 5],
  [6, 0],
  [6, 3],
];

/** A 7×7 grid with a keep/strike solution. The rules don't depend on it being unique, so the tests don't need that. */
export const strikePuzzle: SumStrikePuzzle = {
  grid: [
    [3, 8, 1, 7, 2, 6, 4],
    [5, 2, 9, 1, 4, 7, 3],
    [6, 4, 2, 8, 5, 1, 9],
    [1, 7, 3, 5, 9, 2, 8],
    [9, 1, 6, 4, 3, 8, 2],
    [2, 5, 8, 3, 7, 4, 6],
    [4, 6, 7, 2, 1, 9, 5],
  ],
  solution: Array.from({ length: 7 }, (_row, row) =>
    Array.from({ length: 7 }, (_column, column) => !STRUCK_CELLS.some(([r, c]) => r === row && c === column)),
  ),
};

/** A kept cell: striking it is a mistake. */
export const KEPT_CELLS: readonly Cell[] = [
  [0, 0],
  [3, 3],
  [6, 6],
];

export const strike = (cell: Cell): Move => ({ action: "strike", cell });
export const circle = (cell: Cell): Move => ({ action: "circle", cell });
export const uncircle = (cell: Cell): Move => ({ action: "uncircle", cell });
export const restart: Move = { action: "restart" };

/** Three wrong strikes: every life lost. */
export const threeMistakes: Move[] = KEPT_CELLS.map(strike);
