import { type Cell, CELL_COUNT, givenAt, type SudokuPuzzle, UNIT_COUNT, UNITS_OF_CELL } from "./puzzle";

export type Move =
  | { action: "place" | "note"; cell: Cell; digit: number }
  | { action: "clear"; cell: Cell }
  | { action: "undo" };

/** A move that changed the board, with what it changed so undo can put it back, on top of the moves before it. */
interface UndoFrame {
  readonly cell: Cell;
  /** The digit the cell had before a place or clear. */
  readonly digitBefore: number;
  /** The note a note move toggled, or 0 for a place or clear. */
  readonly noteToggled: number;
  readonly below: UndoFrame | undefined;
}

/**
 * The grid after some moves, with running counts kept alongside the cells so every move costs the same however full
 * the grid is: how many times each digit is in each unit, how many cells are filled, and how many unit and digit
 * pairs clash (a digit more than once in a unit). Undo is a stack of the moves it can take back.
 */
export type Board = Readonly<{
  /** Each cell's digit, givens included, or 0 when empty. */
  digits: readonly number[];
  /** Each cell's notes, one bit per digit (bit 0 for 1). Kept while a digit hides them. */
  notes: readonly number[];
  /** How many times each digit is in each unit: index `unit * 10 + digit`. */
  digitCounts: readonly number[];
  filled: number;
  clashes: number;
  undoStack: UndoFrame | undefined;
}>;

/** A board a replay can change as it plays moves; never handed out as one. */
interface BoardInPlay {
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

export type MoveResult =
  | { accepted: true; board: Board; effect: MoveEffect }
  | { accepted: false; reason: MoveRefusal };

type MovePlayed = { accepted: true; effect: MoveEffect } | { accepted: false; reason: MoveRefusal };

function startBoard(puzzle: SudokuPuzzle): BoardInPlay {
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
    (digit, cell) => digit !== 0 && UNITS_OF_CELL[cell]!.some((unit) => board.digitCounts[unit * 10 + digit]! > 1),
  );
}

/** Applies one move to a copy of the board, or says why it isn't allowed. The board passed in is left as it was. */
export function applyMove(puzzle: SudokuPuzzle, board: Board, move: Move): MoveResult {
  const next = copyToPlay(board);
  const played = playMove(puzzle, next, move);
  return played.accepted ? { accepted: true, board: next, effect: played.effect } : played;
}

/**
 * Replays moves on one board in play, from the start or from a board some earlier moves led to, stopping at the first
 * move the rules refuse, saying which (counting from the first move replayed).
 */
export function replayMoves(
  puzzle: SudokuPuzzle,
  moves: readonly Move[],
  from?: Board,
): { accepted: true; board: Board } | { accepted: false; reason: MoveRefusal; moveIndex: number } {
  const board = from ? copyToPlay(from) : startBoard(puzzle);
  for (const [moveIndex, move] of moves.entries()) {
    const played = playMove(puzzle, board, move);
    if (!played.accepted) return { accepted: false, reason: played.reason, moveIndex };
  }
  return { accepted: true, board };
}

function copyToPlay(board: Board): BoardInPlay {
  return { ...board, digits: [...board.digits], notes: [...board.notes], digitCounts: [...board.digitCounts] };
}

/** Plays one move on the board in play itself, or says why it isn't allowed (leaving the board as it was). */
function playMove(puzzle: SudokuPuzzle, board: BoardInPlay, move: Move): MovePlayed {
  if (isSolved(board)) return { accepted: false, reason: "solved" };
  if (move.action === "undo") return undoLastMove(board);

  const { cell } = move;
  if (givenAt(puzzle, cell) !== 0) return { accepted: false, reason: "given" };
  const digitBefore = board.digits[cell]!;
  switch (move.action) {
    case "place": {
      if (digitBefore === move.digit) return { accepted: false, reason: "same_digit" };
      pushUndo(board, cell, digitBefore, 0);
      setDigit(board, cell, move.digit);
      return { accepted: true, effect: "placed" };
    }
    case "clear": {
      if (digitBefore === 0) return { accepted: false, reason: "cell_empty" };
      pushUndo(board, cell, digitBefore, 0);
      setDigit(board, cell, 0);
      return { accepted: true, effect: "cleared" };
    }
    case "note": {
      if (digitBefore !== 0) return { accepted: false, reason: "cell_filled" };
      pushUndo(board, cell, 0, move.digit);
      board.notes[cell]! ^= noteBit(move.digit);
      return { accepted: true, effect: (board.notes[cell]! & noteBit(move.digit)) !== 0 ? "noted" : "unnoted" };
    }
  }
}

function undoLastMove(board: BoardInPlay): MovePlayed {
  const frame = board.undoStack;
  if (!frame) return { accepted: false, reason: "nothing_to_undo" };
  board.undoStack = frame.below;
  if (frame.noteToggled !== 0) board.notes[frame.cell]! ^= noteBit(frame.noteToggled);
  else setDigit(board, frame.cell, frame.digitBefore);
  return { accepted: true, effect: "undone" };
}

function pushUndo(board: BoardInPlay, cell: Cell, digitBefore: number, noteToggled: number) {
  board.undoStack = { cell, digitBefore, noteToggled, below: board.undoStack };
}

/** Puts a digit (or 0 for none) in a cell, keeping the counts up to date. Notes stay as they are. */
function setDigit(board: BoardInPlay, cell: Cell, digit: number) {
  const before = board.digits[cell]!;
  const units = UNITS_OF_CELL[cell]!;
  if (before !== 0) {
    board.filled -= 1;
    for (const unit of units) {
      const count = --board.digitCounts[unit * 10 + before]!;
      if (count === 1) board.clashes -= 1;
    }
  }
  if (digit !== 0) {
    board.filled += 1;
    for (const unit of units) {
      const count = ++board.digitCounts[unit * 10 + digit]!;
      if (count === 2) board.clashes += 1;
    }
  }
  board.digits[cell] = digit;
}

function noteBit(digit: number): number {
  return 1 << (digit - 1);
}

export function isMoveShaped(value: unknown): value is Move {
  if (typeof value !== "object" || value === null) return false;
  const { action, cell, digit } = value as Record<string, unknown>;
  if (action === "undo") return cell === undefined && digit === undefined;
  if (!isCell(cell)) return false;
  if (action === "clear") return digit === undefined;
  return (action === "place" || action === "note") && isDigit(digit);
}

/** Only the move's own fields, so nothing else a client sent is kept. */
export function normaliseMove(move: Move): Move {
  switch (move.action) {
    case "undo":
      return { action: "undo" };
    case "clear":
      return { action: "clear", cell: move.cell };
    default:
      return { action: move.action, cell: move.cell, digit: move.digit };
  }
}

export function sameMove(first: Move, second: Move): boolean {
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
