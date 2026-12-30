import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { clashingCells, clashingUnitsOf, isFullWithClashes, type Move } from "../../../games/sudoku/board";
import { outcomeOf } from "../../../games/sudoku/outcome";
import { boardOf, phaseOf, submitMove, type SudokuProgress } from "../../../games/sudoku/progress";
import { type Cell, CELL_COUNT, givenAt, type PublicSudokuPuzzle } from "../../../games/sudoku/puzzle";
import { placedMessage, refusalMessage } from "./feedback";

export interface SudokuGameOptions {
  puzzle: PublicSudokuPuzzle;
  /** The player's move log, owned by the page (which saves it). */
  progress: SudokuProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: SudokuProgress) => void;
}

/**
 * Game state for one Sudoku puzzle: the board the moves lead to, the selected cell, whether digits go in as notes, and
 * feedback. Every rule decision is delegated to `games/sudoku`.
 */
export function useSudokuGame({ puzzle, progress, onProgress }: SudokuGameOptions) {
  const [selected, setSelected] = useState<Cell>(() => firstEmptyCell(puzzle));
  const [notesMode, setNotesMode] = useState(false);
  const { feedback, show, clear: clearFeedback } = useFeedback();
  // Worked out once per progress: the rules remember the board each replay or move leads to.
  const board = boardOf(puzzle, progress);

  function makeMove(move: Move) {
    const submission = submitMove(puzzle, progress, move);
    if (!submission.accepted) {
      show(refusalMessage(submission.reason));
      return;
    }
    // An earlier message, such as a clash since put right, goes once a move says nothing of its own.
    const message =
      submission.effect === "placed"
        ? placedMessage(clashingUnitsOf(submission.board, selected), isFullWithClashes(submission.board))
        : undefined;
    if (message) show(message);
    else clearFeedback();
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
  };
}

function firstEmptyCell(puzzle: PublicSudokuPuzzle): Cell {
  const cell = Array.from({ length: CELL_COUNT }, (_, index) => index).find((index) => givenAt(puzzle, index) === 0);
  return cell ?? 0;
}
