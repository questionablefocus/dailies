import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { type Board, clashingCells, type Move } from "../../../games/sudoku/board";
import { outcomeOf } from "../../../games/sudoku/outcome";
import { boardOf, phaseOf, submitMove, type SudokuProgress } from "../../../games/sudoku/progress";
import {
  boxOf,
  type Cell,
  CELL_COUNT,
  columnOf,
  GRID_SIZE,
  type PublicSudokuPuzzle,
  rowOf,
} from "../../../games/sudoku/puzzle";
import { placedMessage, refusalMessage } from "./feedback";

export interface SudokuGameOptions {
  puzzle: PublicSudokuPuzzle;
  /** The player's move log, owned by the page (which saves it). */
  progress: SudokuProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: SudokuProgress) => void;
}

const ARROW_STEPS: Readonly<Record<string, readonly [rows: number, columns: number]>> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** The arrow keys that move the selection. */
export const ARROW_KEYS = Object.keys(ARROW_STEPS);

/**
 * Game state for one Sudoku puzzle: the board the moves lead to, the selected cell, whether digits go in as notes, and
 * feedback. Every rule decision is delegated to `games/sudoku`.
 */
export function useSudokuGame({ puzzle, progress, onProgress }: SudokuGameOptions) {
  const [selected, setSelected] = useState<Cell>(() => firstEmptyCell(puzzle));
  const [notesMode, setNotesMode] = useState(false);
  const { feedback, show } = useFeedback();
  // Worked out once per progress: the rules remember the board each replay or move leads to.
  const board = boardOf(puzzle, progress);

  function makeMove(move: Move) {
    const submission = submitMove(puzzle, progress, move);
    if (!submission.accepted) {
      show(refusalMessage(submission.reason));
      return;
    }
    if (move.action === "place") {
      const message = placedMessage(
        clashingUnitsOf(submission.board, move.cell),
        submission.board.filled === CELL_COUNT && submission.board.clashes > 0,
      );
      if (message) show(message);
    }
    onProgress(submission.progress);
  }

  return {
    board,
    outcome: outcomeOf(puzzle, progress),
    phase: phaseOf(puzzle, progress),
    clashes: clashingCells(board),
    selected,
    select: setSelected,
    notesMode,
    toggleNotesMode: () => setNotesMode((on) => !on),
    feedback,
    /** Places the digit in the selected cell, or notes it there in notes mode. */
    enterDigit: (digit: number) => makeMove({ action: notesMode ? "note" : "place", cell: selected, digit }),
    clear: () => makeMove({ action: "clear", cell: selected }),
    undo: () => makeMove({ action: "undo" }),
    /** Moves the selection one cell for an arrow key, stopping at the edges. */
    moveSelection: (key: string) => setSelected((cell) => stepFrom(cell, key)),
  };
}

function firstEmptyCell(puzzle: PublicSudokuPuzzle): Cell {
  return Math.max(0, puzzle.givens.indexOf("0"));
}

function stepFrom(cell: Cell, key: string): Cell {
  const [rows, columns] = ARROW_STEPS[key] ?? [0, 0];
  return clamp(rowOf(cell) + rows) * GRID_SIZE + clamp(columnOf(cell) + columns);
}

function clamp(index: number): number {
  return Math.min(GRID_SIZE - 1, Math.max(0, index));
}

/** Which of a cell's row, column and box hold its digit somewhere else. */
function clashingUnitsOf(board: Board, cell: Cell): string[] {
  const digit = board.digits[cell];
  const clashesIn = (sameUnit: (other: Cell) => boolean) =>
    board.digits.some((other, index) => index !== cell && other === digit && sameUnit(index));
  return [
    clashesIn((other) => rowOf(other) === rowOf(cell)) ? "row" : undefined,
    clashesIn((other) => columnOf(other) === columnOf(cell)) ? "column" : undefined,
    clashesIn((other) => boxOf(other) === boxOf(cell)) ? "box" : undefined,
  ].filter((unit) => unit !== undefined);
}
