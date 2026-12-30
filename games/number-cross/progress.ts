import { createMoveLog, type MoveLogProgress, type SubmitMoveRefusal as MoveLogRefusal } from "../move-log";
import { isSolved, livesLeft, type Move, type MoveRefusal, numberCrossMoves } from "./board";
import { GAME_NAME, type NumberCrossPuzzle } from "./puzzle";

/**
 * A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. Append-only, even though
 * the board can be restarted: the board is replayed from the moves after the last restart.
 */
export type NumberCrossProgress = MoveLogProgress<Move>;

/**
 * A log longer than this is refused, and the browser refuses moves past it. An attempt takes at most 12 places and 3
 * mistakes, so it allows about 30 restarts.
 */
export const MAX_MOVES = 500;

export type SubmitMoveRefusal = MoveLogRefusal<MoveRefusal>;

const moveLog = createMoveLog({ name: GAME_NAME, maxMoves: MAX_MOVES, ...numberCrossMoves });

export const { startProgress, hasStarted, boardOf, submitMove, replayProgress, extendsProgress } = moveLog;

/** How many times the player has restarted. */
export function restartsIn(progress: NumberCrossProgress): number {
  return progress.moves.filter((move) => move.action === "restart").length;
}

/**
 * Where a play stands: still playing, locked until a restart, out of moves for good (even when out of lives too, since
 * a restart is a move), or solved.
 */
export type NumberCrossPhase = "playing" | "out-of-lives" | "out-of-moves" | "solved";

export function phaseOf(puzzle: NumberCrossPuzzle, progress: NumberCrossProgress): NumberCrossPhase {
  const board = boardOf(puzzle, progress);
  if (isSolved(board)) return "solved";
  if (moveLog.isFull(progress)) return "out-of-moves";
  return livesLeft(board.mistakes) === 0 ? "out-of-lives" : "playing";
}
