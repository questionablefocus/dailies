import type { BoardMoves, MovePlayed } from "../move-log";
import { type Cell, CELL_COUNT, givenAt, type PublicSudokuPuzzle, UNIT_COUNT, UNITS_OF_CELL } from "./puzzle";

export type Move =
  | { action: "place" | "note"; cell: Cell; digit: number }
  | { action: "clear"; cell: Cell }
  | { action: "undo" };

/** A cell as it was before a move changed it, on top of the cells earlier moves changed. Undo puts it back. */
export interface UndoFrame {
  readonly cell: Cell;
  readonly digit: number;
  readonly notes: number;
  readonly below: UndoFrame | undefined;
}

/**
 * The grid after some moves, with running counts kept alongside the cells so every move costs the same however full
 * the grid is: how many times each digit is in each unit, how many cells are filled, and how many unit and digit
 * pairs clash (a digit more than once in a unit).
 */
export type Board = Readonly<{
  /** Each cell's digit, givens included, or 0 when empty. */
  digits: readonly number[];
  /** Each cell's notes, one bit per digit (bit 0 for 1). Kept while a digit hides them. */
  notes: readonly number[];
  /** How many times each digit is in each unit, at `countIndex(unit, digit)`. */
  digitCounts: readonly number[];
  filled: number;
  clashes: number;
  /**
   * What undo can take back, newest first (read it with `canUndo`). Frames are never changed, so a copied board shares
   * the frames below its own.
   */
  undoStack: UndoFrame | undefined;
}>;

/** A board a replay can change as it plays moves; handed out only as a `Board`. */
export interface BoardInPlay {
  digits: number[];
  notes: number[];
  digitCounts: number[];
  filled: number;
  clashes: number;
  undoStack: UndoFrame | undefined;
}

export type MoveRefusal =
  /** Givens can't be changed or noted. */
  | "given"
  /** The cell already holds that digit. */
  | "same_digit"
  /** Only a filled cell can be cleared. */
  | "cell_empty"
  /** Notes go in empty cells only. */
  | "cell_filled"
  /** Every move has been undone already. */
  | "nothing_to_undo"
  /** Nothing is added after a solve. */
  | "solved";

/** What a move did. */
export type MoveEffect = "placed" | "cleared" | "noted" | "unnoted" | "undone";

function startBoard(puzzle: PublicSudokuPuzzle): BoardInPlay {
  const board: BoardInPlay = {
    digits: Array<number>(CELL_COUNT).fill(0),
    notes: Array<number>(CELL_COUNT).fill(0),
    digitCounts: Array<number>(UNIT_COUNT * 10).fill(0),
    filled: 0,
    clashes: 0,
    undoStack: undefined,
  };
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const given = givenAt(puzzle, cell);
    if (given !== 0) setDigit(board, cell, given);
  }
  return board;
}

/** Where a unit's count of a digit is in `digitCounts`. */
function countIndex(unit: number, digit: number): number {
  return unit * 10 + digit;
}

/** The grid is full and nothing clashes, so (with one solution) it is the solution. */
export function isSolved(board: Board): boolean {
  return board.filled === CELL_COUNT && board.clashes === 0;
}

export function canUndo(board: Board): boolean {
  return board.undoStack !== undefined;
}

/** The digits noted in a cell, smallest first. */
export function notesAt(board: Board, cell: Cell): number[] {
  const mask = board.notes[cell]!;
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => (mask & noteBit(digit)) !== 0);
}

/** For each cell, whether its digit is also elsewhere in its row, column or box. Worked out from the rules alone. */
export function clashingCells(board: Board): boolean[] {
  return board.digits.map(
    (digit, cell) =>
      digit !== 0 && UNITS_OF_CELL[cell]!.some((unit) => board.digitCounts[countIndex(unit, digit)]! > 1),
  );
}

/** The three kinds of unit a cell is in, in the order of `UNITS_OF_CELL`. */
export const UNIT_KINDS = ["row", "column", "box"] as const;

export type UnitKind = (typeof UNIT_KINDS)[number];

/** Which of a cell's row, column and box hold its digit somewhere else; none for an empty cell. */
export function clashingUnitsOf(board: Board, cell: Cell): UnitKind[] {
  const digit = board.digits[cell]!;
  if (digit === 0) return [];
  return UNIT_KINDS.filter((_, index) => board.digitCounts[countIndex(UNITS_OF_CELL[cell]![index]!, digit)]! > 1);
}

/** Every cell is filled but something clashes, so the grid isn't solved yet. */
export function isFullWithClashes(board: Board): boolean {
  return board.filled === CELL_COUNT && board.clashes > 0;
}

function copyToPlay(board: Board): BoardInPlay {
  return { ...board, digits: [...board.digits], notes: [...board.notes], digitCounts: [...board.digitCounts] };
}

/** Plays one move on the board in play itself, or says why it isn't allowed (leaving the board as it was). */
function playMove(puzzle: PublicSudokuPuzzle, board: BoardInPlay, move: Move): MovePlayed<MoveEffect, MoveRefusal> {
  if (isSolved(board)) return { accepted: false, reason: "solved" };
  if (move.action === "undo") return undoLastMove(board);

  const { cell } = move;
  if (givenAt(puzzle, cell) !== 0) return { accepted: false, reason: "given" };
  const digitBefore = board.digits[cell]!;
  switch (move.action) {
    case "place": {
      if (digitBefore === move.digit) return { accepted: false, reason: "same_digit" };
      pushUndo(board, cell);
      setDigit(board, cell, move.digit);
      return { accepted: true, effect: "placed" };
    }
    case "clear": {
      if (digitBefore === 0) return { accepted: false, reason: "cell_empty" };
      pushUndo(board, cell);
      setDigit(board, cell, 0);
      return { accepted: true, effect: "cleared" };
    }
    case "note": {
      if (digitBefore !== 0) return { accepted: false, reason: "cell_filled" };
      pushUndo(board, cell);
      board.notes[cell]! ^= noteBit(move.digit);
      return { accepted: true, effect: (board.notes[cell]! & noteBit(move.digit)) !== 0 ? "noted" : "unnoted" };
    }
  }
}

function pushUndo(board: BoardInPlay, cell: Cell) {
  board.undoStack = { cell, digit: board.digits[cell]!, notes: board.notes[cell]!, below: board.undoStack };
}

function undoLastMove(board: BoardInPlay): MovePlayed<MoveEffect, MoveRefusal> {
  const frame = board.undoStack;
  if (!frame) return { accepted: false, reason: "nothing_to_undo" };
  board.undoStack = frame.below;
  setDigit(board, frame.cell, frame.digit);
  board.notes[frame.cell] = frame.notes;
  return { accepted: true, effect: "undone" };
}

/** Puts a digit (or 0 for none) in a cell, keeping the counts up to date. Notes stay as they are. */
function setDigit(board: BoardInPlay, cell: Cell, digit: number) {
  const before = board.digits[cell]!;
  if (before === digit) return;
  const units = UNITS_OF_CELL[cell]!;
  if (before !== 0) {
    board.filled -= 1;
    for (const unit of units) {
      const count = --board.digitCounts[countIndex(unit, before)]!;
      if (count === 1) board.clashes -= 1;
    }
  }
  if (digit !== 0) {
    board.filled += 1;
    for (const unit of units) {
      const count = ++board.digitCounts[countIndex(unit, digit)]!;
      if (count === 2) board.clashes += 1;
    }
  }
  board.digits[cell] = digit;
}

function noteBit(digit: number): number {
  return 1 << (digit - 1);
}

/** The move, with only its own fields so nothing else a client sent is kept, or undefined if it isn't one. */
function parseMove(value: unknown): Move | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { action, cell, digit } = value as Record<string, unknown>;
  if (action === "undo") return cell === undefined && digit === undefined ? { action } : undefined;
  if (!isCell(cell)) return undefined;
  if (action === "clear") return digit === undefined ? { action, cell } : undefined;
  return (action === "place" || action === "note") && isDigit(digit) ? { action, cell, digit } : undefined;
}

function sameMove(first: Move, second: Move): boolean {
  return (
    first.action === second.action &&
    ("cell" in first ? first.cell : undefined) === ("cell" in second ? second.cell : undefined) &&
    ("digit" in first ? first.digit : undefined) === ("digit" in second ? second.digit : undefined)
  );
}

function isCell(value: unknown): value is Cell {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < CELL_COUNT;
}

function isDigit(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 9;
}

/** How Sudoku's moves play out on its board, for its move log. */
export const sudokuMoves: BoardMoves<PublicSudokuPuzzle, Move, Board, BoardInPlay, MoveEffect, MoveRefusal> = {
  startBoard,
  copyToPlay,
  playMove,
  parseMove,
  sameMove,
};
