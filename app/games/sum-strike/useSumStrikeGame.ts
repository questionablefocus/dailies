import { useState } from "react";

import { useFeedback } from "~/components/feedback";
import type { LivesFeedback, LivesFeedbackKind } from "~/components/lives-feedback";

import { cellState, lineSums, livesLeft, type Move } from "../../../games/sum-strike/board";
import { outcomeOf } from "../../../games/sum-strike/outcome";
import { boardOf, phaseOf, submitMove, type SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { Cell, SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { effectFeedback, refusalFeedback } from "./feedback";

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
 * Game state for one Sum Strike puzzle: the board the moves lead to, what tapping does, and feedback. Every rule decision
 * is delegated to `games/sum-strike`.
 */
export function useSumStrikeGame({ puzzle, progress, onProgress }: SumStrikeGameOptions) {
  const [mode, setMode] = useState<TapMode>("strike");
  const { feedback, show } = useFeedback<LivesFeedbackKind>();
  // Worked out once per progress: the rules remember the board each replay or move leads to.
  const board = boardOf(puzzle, progress);
  const outcome = outcomeOf(puzzle, progress);

  function showFeedback({ message, kind }: LivesFeedback) {
    show(message, kind);
  }

  function makeMove(move: Move) {
    const submission = submitMove(puzzle, progress, move);
    if (!submission.accepted) {
      showFeedback(refusalFeedback(submission.reason));
      return;
    }
    const effect = effectFeedback(submission.effect, livesLeft(submission.board.mistakes));
    if (effect) showFeedback(effect);
    onProgress(submission.progress);
  }

  /** In strike mode a tap strikes the cell out; in circle mode it circles an open cell or uncircles a circled one. */
  function tapCell(cell: Cell) {
    const state = cellState(board, cell);
    if (mode === "strike") makeMove({ action: "strike", cell });
    else makeMove({ action: state === "circled" ? "uncircle" : "circle", cell });
  }

  return {
    board,
    outcome,
    phase: phaseOf(puzzle, progress),
    lineSums: lineSums(puzzle, board),
    mode,
    setMode,
    feedback,
    tapCell,
    restart: () => makeMove({ action: "restart" }),
  };
}
