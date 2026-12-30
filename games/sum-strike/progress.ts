import { gameBySlug } from "../catalog";
import { createMoveLog, type MoveLogProgress, type SubmitMoveRefusal as MoveLogRefusal } from "../move-log";
import { isSolved, livesLeft, type Move, type MoveRefusal, sumStrikeMoves } from "./board";
import type { SumStrikePuzzle } from "./puzzle";

/**
 * A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. Append-only, even though
 * circles can be removed and the board restarted: the board is replayed from the moves after the last restart.
 */
export type SumStrikeProgress = MoveLogProgress<Move>;

/** A log longer than this is refused, and the browser refuses moves past it. */
export const MAX_MOVES = 1000;

export type SubmitMoveRefusal = MoveLogRefusal<MoveRefusal>;

const moveLog = createMoveLog({ name: gameBySlug["sum-strike"].name, maxMoves: MAX_MOVES, ...sumStrikeMoves });

export const { startProgress, hasStarted, boardOf, submitMove, replayProgress, extendsProgress } = moveLog;

/** How many times the player has restarted. */
export function restartsIn(progress: SumStrikeProgress): number {
  return progress.moves.filter((move) => move.action === "restart").length;
}

/** Where a play stands: still playing, locked until a restart, out of moves for good, or solved. */
export type SumStrikePhase = "playing" | "out-of-lives" | "out-of-moves" | "solved";

export function phaseOf(puzzle: SumStrikePuzzle, progress: SumStrikeProgress): SumStrikePhase {
  const board = boardOf(puzzle, progress);
  if (isSolved(board)) return "solved";
  if (moveLog.isFull(progress)) return "out-of-moves";
  return livesLeft(board.mistakes) === 0 ? "out-of-lives" : "playing";
}
