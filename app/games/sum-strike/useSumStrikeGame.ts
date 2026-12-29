import { useState } from "react";

import { useFeedback } from "~/components/feedback";

import { cellState, lineSums, livesLeft, type Move } from "../../../games/sum-strike/board";
import { outcomeOf } from "../../../games/sum-strike/outcome";
import { boardOf, MAX_MOVES, submitMove, type SumStrikeProgress } from "../../../games/sum-strike/progress";
import type { Cell, SumStrikePuzzle } from "../../../games/sum-strike/puzzle";
import { effectMessage, refusalMessage } from "./feedback";

/** Where a play stands: still playing, locked until a restart, out of moves for good, or solved. */
export type SumStrikePhase = "playing" | "out-of-lives" | "out-of-moves" | "solved";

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
  // Worked out once per progress: the rules remember the board each replay or move leads to.
  const board = boardOf(puzzle, progress);
  const outcome = outcomeOf(puzzle, progress);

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
    const state = cellState(board, cell);
    if (mode === "strike") makeMove({ action: "strike", cell });
    else makeMove({ action: state === "circled" ? "uncircle" : "circle", cell });
  }

  return {
    board,
    outcome,
    phase: phaseOf(outcome.solved, progress.moves.length, livesLeft(board)),
    lineSums: lineSums(puzzle, board),
    livesLeft: livesLeft(board),
    mode,
    setMode,
    feedback,
    tapCell,
    restart: () => makeMove({ action: "restart" }),
  };
}

function phaseOf(solved: boolean, moveCount: number, lives: number): SumStrikePhase {
  if (solved) return "solved";
  if (moveCount >= MAX_MOVES) return "out-of-moves";
  return lives === 0 ? "out-of-lives" : "playing";
}
