import {
  applyMove,
  type Board,
  isSolved,
  livesLeft,
  isMoveShaped,
  type Move,
  type MoveEffect,
  type MoveRefusal,
  normaliseMove,
  replayMoves,
  sameMove,
} from "./board";
import type { SumStrikePuzzle } from "./puzzle";

/**
 * A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. Append-only, even though
 * circles can be removed and the board restarted: the board is replayed from the moves after the last restart.
 */
export interface SumStrikeProgress {
  moves: Move[];
}

/** A log longer than this is refused, and the browser refuses moves past it. */
export const MAX_MOVES = 1000;

export function startProgress(): SumStrikeProgress {
  return { moves: [] };
}

/** A play has started once a move is made; until then there is nothing to save. */
export function hasStarted(progress: SumStrikeProgress): boolean {
  return progress.moves.length > 0;
}

/**
 * The board each replayed or extended progress leads to on a puzzle, remembered with that puzzle and progress, so a
 * request or a page that replays a log once can then work out the outcome and draw the board without replaying it
 * again. Puzzles, progress and boards are never changed once made, so a remembered board stays right.
 */
const boardsByPuzzle = new WeakMap<SumStrikePuzzle, WeakMap<SumStrikeProgress, Board>>();

function rememberBoard(puzzle: SumStrikePuzzle, progress: SumStrikeProgress, board: Board) {
  const boards = boardsByPuzzle.get(puzzle) ?? new WeakMap<SumStrikeProgress, Board>();
  boardsByPuzzle.set(puzzle, boards);
  boards.set(progress, board);
}

/**
 * The board after every move: the one remembered for this puzzle and progress if they were replayed or extended here,
 * otherwise replayed now. Progress must follow the rules (see `replayProgress`).
 */
export function boardOf(puzzle: SumStrikePuzzle, progress: SumStrikeProgress): Board {
  const remembered = boardsByPuzzle.get(puzzle)?.get(progress);
  if (remembered) return remembered;
  const replay = replayProgress(puzzle, progress);
  if (!replay.valid) throw new Error(`Recorded Strikeout progress breaks the rules (${replay.reason})`);
  rememberBoard(puzzle, progress, replay.board);
  return replay.board;
}

/** Why a move wasn't added to the log: the rules refuse it, or the log is at its cap. */
export type SubmitMoveRefusal = MoveRefusal | "too_many_moves";

export type SubmitMoveResult =
  | { accepted: true; progress: SumStrikeProgress; board: Board; effect: MoveEffect }
  | { accepted: false; reason: SubmitMoveRefusal };

/** Makes a move on the board the progress leads to, adding it to the log if the rules allow it. */
export function submitMove(puzzle: SumStrikePuzzle, progress: SumStrikeProgress, move: Move): SubmitMoveResult {
  if (progress.moves.length >= MAX_MOVES) return { accepted: false, reason: "too_many_moves" };
  const result = applyMove(puzzle, boardOf(puzzle, progress), move);
  if (!result.accepted) return result;
  const extended = { moves: [...progress.moves, normaliseMove(move)] };
  rememberBoard(puzzle, extended, result.board);
  return { accepted: true, progress: extended, board: result.board, effect: result.effect };
}

export type ProgressReplay =
  | { valid: true; progress: SumStrikeProgress; board: Board }
  | { valid: false; reason: "malformed" }
  | { valid: false; reason: MoveRefusal; moveIndex: number };

/**
 * Re-checks a progress snapshot sent by a client (for example before saving it on the server) by replaying every move
 * through the rules, in one pass on one board. The board is remembered with the progress it returns.
 */
export function replayProgress(puzzle: SumStrikePuzzle, snapshot: unknown): ProgressReplay {
  if (!isProgressShaped(snapshot)) return { valid: false, reason: "malformed" };
  const replay = replayMoves(puzzle, snapshot.moves);
  if (!replay.accepted) return { valid: false, reason: replay.reason, moveIndex: replay.moveIndex };
  const progress = { moves: snapshot.moves.map(normaliseMove) };
  rememberBoard(puzzle, progress, replay.board);
  return { valid: true, progress, board: replay.board };
}

function isProgressShaped(snapshot: unknown): snapshot is SumStrikeProgress {
  if (typeof snapshot !== "object" || snapshot === null) return false;
  const { moves } = snapshot as Record<string, unknown>;
  return Array.isArray(moves) && moves.length <= MAX_MOVES && moves.every(isMoveShaped);
}

/** How many times the player has restarted. */
export function restartsIn(progress: SumStrikeProgress): number {
  return progress.moves.filter((move) => move.action === "restart").length;
}

/** Where a play stands: still playing, locked until a restart, out of moves for good, or solved. */
export type SumStrikePhase = "playing" | "out-of-lives" | "out-of-moves" | "solved";

export function phaseOf(puzzle: SumStrikePuzzle, progress: SumStrikeProgress): SumStrikePhase {
  const board = boardOf(puzzle, progress);
  if (isSolved(board)) return "solved";
  if (progress.moves.length >= MAX_MOVES) return "out-of-moves";
  return livesLeft(board.mistakes) === 0 ? "out-of-lives" : "playing";
}

/** True when `next` keeps every saved move, in order, and only adds moves after them. */
export function extendsProgress(saved: SumStrikeProgress, next: SumStrikeProgress): boolean {
  return saved.moves.every((move, index) => {
    const nextMove = next.moves[index];
    return nextMove !== undefined && sameMove(move, nextMove);
  });
}
