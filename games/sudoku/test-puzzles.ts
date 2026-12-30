import type { Move } from "./board";
import { type Cell, CELL_COUNT, type SudokuPuzzle } from "./puzzle";

/** A well-known puzzle with one solution. The rules don't depend on it being unique, so the tests don't need that. */
export const sudokuPuzzle: SudokuPuzzle = {
  givens: "530070000600195000098000060800060003400803001700020006060000280000419005000080079",
  solution: "534678912672195348198342567859761423426853791713924856961537284287419635345286179",
  difficulty: "hard",
};

/** The cells the player fills in. */
export const EMPTY_CELLS: readonly Cell[] = Array.from({ length: CELL_COUNT }, (_, cell) => cell).filter(
  (cell) => sudokuPuzzle.givens[cell] === "0",
);

/** A given cell: the 5 in the top-left corner. */
export const GIVEN_CELL: Cell = 0;

/** The top row's first empty cell (row 0, column 2), whose solution is 4. */
export const EMPTY_CELL: Cell = 2;

export const solutionAt = (cell: Cell): number => Number(sudokuPuzzle.solution[cell]);

export const place = (cell: Cell, digit: number): Move => ({ action: "place", cell, digit });
export const note = (cell: Cell, digit: number): Move => ({ action: "note", cell, digit });
export const clear = (cell: Cell): Move => ({ action: "clear", cell });
export const undo: Move = { action: "undo" };

/** Every empty cell filled in with its solution digit, in order. */
export const solvingMoves: Move[] = EMPTY_CELLS.map((cell) => place(cell, solutionAt(cell)));
