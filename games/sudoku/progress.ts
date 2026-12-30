import { createMoveLog, type MoveLogProgress } from "../move-log";
import { isSolved, type Move, sudokuMoves } from "./board";
import type { PublicSudokuPuzzle } from "./puzzle";

/**
 * A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. Append-only, even though
 * digits can be cleared and moves undone: undo is a move of its own, and the grid is replayed from the whole log.
 */
export type SudokuProgress = MoveLogProgress<Move>;

/** A log longer than this is refused, and the browser refuses moves past it. */
export const MAX_MOVES = 1000;

const moveLog = createMoveLog({ name: "Sudoku", maxMoves: MAX_MOVES, ...sudokuMoves });

export const { startProgress, hasStarted, boardOf, submitMove, replayProgress, extendsProgress } = moveLog;

/** Where a play stands: still playing, out of moves for good, or solved. */
export type SudokuPhase = "playing" | "out-of-moves" | "solved";

export function phaseOf(puzzle: PublicSudokuPuzzle, progress: SudokuProgress): SudokuPhase {
  if (isSolved(boardOf(puzzle, progress))) return "solved";
  return moveLog.isFull(progress) ? "out-of-moves" : "playing";
}
