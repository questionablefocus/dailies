import {
  applyMove,
  type Board,
  isMoveShaped,
  isSolved,
  type Move,
  type MoveEffect,
  type MoveRefusal,
  normaliseMove,
  replayMoves,
  sameMove,
} from "./board";
import type { SudokuPuzzle } from "./puzzle";

/**
 * A player's progress on one puzzle: every move, in order. Stored as JSON in `plays.progress`. Append-only, even though
 * digits can be cleared and moves undone: undo is a move of its own, and the grid is replayed from the whole log.
 */
export interface SudokuProgress {
  moves: Move[];
}

/** A log longer than this is refused, and the browser refuses moves past it. */
export const MAX_MOVES = 2000;

export function startProgress(): SudokuProgress {
  return { moves: [] };
}

/** A play has started once a move is made; until then there is nothing to save. */
export function hasStarted(progress: SudokuProgress): boolean {
  return progress.moves.length > 0;
}

/**
 * The board each replayed or extended progress leads to on a puzzle, remembered with that puzzle and progress, so a
 * request or a page that replays a log once can then work out the outcome and draw the grid without replaying it
 * again. Puzzles, progress and boards are never changed once made, so a remembered board stays right.
 */
const boardsByPuzzle = new WeakMap<SudokuPuzzle, WeakMap<SudokuProgress, Board>>();

function rememberBoard(puzzle: SudokuPuzzle, progress: SudokuProgress, board: Board) {
  const boards = boardsByPuzzle.get(puzzle) ?? new WeakMap<SudokuProgress, Board>();
  boardsByPuzzle.set(puzzle, boards);
  boards.set(progress, board);
}

/**
 * The board after every move: the one remembered for this puzzle and progress if they were replayed or extended here,
 * otherwise replayed now. Progress must follow the rules (see `replayProgress`).
 */
export function boardOf(puzzle: SudokuPuzzle, progress: SudokuProgress): Board {
  const remembered = boardsByPuzzle.get(puzzle)?.get(progress);
  if (remembered) return remembered;
  const replay = replayProgress(puzzle, progress);
  if (!replay.valid) throw new Error(`Recorded Sudoku progress breaks the rules (${replay.reason})`);
  rememberBoard(puzzle, progress, replay.board);
  return replay.board;
}

/** Why a move wasn't added to the log: the rules refuse it, or the log is at its cap. */
export type SubmitMoveRefusal = MoveRefusal | "too_many_moves";

export type SubmitMoveResult =
  | { accepted: true; progress: SudokuProgress; board: Board; effect: MoveEffect }
  | { accepted: false; reason: SubmitMoveRefusal };

/** Makes a move on the board the progress leads to, adding it to the log if the rules allow it. */
export function submitMove(puzzle: SudokuPuzzle, progress: SudokuProgress, move: Move): SubmitMoveResult {
  if (progress.moves.length >= MAX_MOVES) return { accepted: false, reason: "too_many_moves" };
  const result = applyMove(puzzle, boardOf(puzzle, progress), move);
  if (!result.accepted) return result;
  const extended = { moves: [...progress.moves, normaliseMove(move)] };
  rememberBoard(puzzle, extended, result.board);
  return { accepted: true, progress: extended, board: result.board, effect: result.effect };
}

export type ProgressReplay =
  | { valid: true; progress: SudokuProgress; board: Board }
  | { valid: false; reason: "malformed" }
  | { valid: false; reason: MoveRefusal; moveIndex: number };

/**
 * Re-checks a progress snapshot sent by a client (for example before saving it on the server) by replaying its moves
 * through the rules, in one pass on one board. When the snapshot keeps every move of `saved` (progress already checked,
 * such as the play the server has stored), only the moves after them are replayed, on the board `saved` leads to, so a
 * save never replays a long log twice. The board is remembered with the progress it returns.
 */
export function replayProgress(puzzle: SudokuPuzzle, snapshot: unknown, saved?: SudokuProgress): ProgressReplay {
  if (!isProgressShaped(snapshot)) return { valid: false, reason: "malformed" };
  const resumeFrom = saved !== undefined && extendsProgress(saved, snapshot) ? saved : undefined;
  const alreadyChecked = resumeFrom?.moves.length ?? 0;
  const startBoard = resumeFrom && boardOf(puzzle, resumeFrom);
  const replay = replayMoves(puzzle, snapshot.moves.slice(alreadyChecked), startBoard);
  if (!replay.accepted) {
    return { valid: false, reason: replay.reason, moveIndex: alreadyChecked + replay.moveIndex };
  }
  const progress = { moves: snapshot.moves.map(normaliseMove) };
  rememberBoard(puzzle, progress, replay.board);
  return { valid: true, progress, board: replay.board };
}

function isProgressShaped(snapshot: unknown): snapshot is SudokuProgress {
  if (typeof snapshot !== "object" || snapshot === null) return false;
  const { moves } = snapshot as Record<string, unknown>;
  return Array.isArray(moves) && moves.length <= MAX_MOVES && moves.every(isMoveShaped);
}

/** Where a play stands: still playing, out of moves for good, or solved. */
export type SudokuPhase = "playing" | "out-of-moves" | "solved";

export function phaseOf(puzzle: SudokuPuzzle, progress: SudokuProgress): SudokuPhase {
  if (isSolved(boardOf(puzzle, progress))) return "solved";
  return progress.moves.length >= MAX_MOVES ? "out-of-moves" : "playing";
}

/** True when `next` keeps every saved move, in order, and only adds moves after them. */
export function extendsProgress(saved: SudokuProgress, next: SudokuProgress): boolean {
  return saved.moves.every((move, index) => {
    const nextMove = next.moves[index];
    return nextMove !== undefined && sameMove(move, nextMove);
  });
}
