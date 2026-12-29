import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { columnSums, livesLeft, type Move, rowSums } from "../../../games/sum-strike/board";
import { boardOf, submitMove, type SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { Cell, SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { effectMessage, refusalMessage } from "./feedback";

/** What tapping a cell does: strike it out, or circle and uncircle it as a note. */
export type TapMode = "strike" | "circle";

export interface SumStrikeGameOptions {
  puzzle: SumStrikePuzzle;
  /** The player's move log, owned by the page (which saves it). */
  progress: SumStrikeProgress;
  /** Called with the new progress after every move. */
  onProgress: (progress: SumStrikeProgress) => void;
}

/**
 * Game state for one Strikeout puzzle: the board the moves lead to, what tapping does, and feedback. Every rule decision
 * is delegated to `games/sum-strike`.
 */
export function useSumStrikeGame({ puzzle, progress, onProgress }: SumStrikeGameOptions) {
  const [mode, setMode] = useState<TapMode>("strike");
  const { feedback, show } = useFeedback();
  const board = boardOf(puzzle, progress);

  function makeMove(move: Move) {
    const submission = submitMove(puzzle, progress, move);
    if (!submission.accepted) {
      show(refusalMessage(submission.reason));
      return;
    }
    const message = effectMessage(submission.effect, livesLeft(submission.board));
    if (message) show(message);
    onProgress(submission.progress);
  }

  /** In strike mode a tap strikes the cell out; in circle mode it circles an open cell or uncircles a circled one. */
  function tapCell(cell: Cell) {
    const state = board.cells[cell[0]]![cell[1]]!;
    if (mode === "strike") makeMove({ action: "strike", cell });
    else makeMove({ action: state === "circled" ? "uncircle" : "circle", cell });
  }

  return {
    board,
    rowSums: rowSums(puzzle, board),
    columnSums: columnSums(puzzle, board),
    livesLeft: livesLeft(board),
    mode,
    setMode,
    feedback,
    tapCell,
    restart: () => makeMove({ action: "restart" }),
  };
}
