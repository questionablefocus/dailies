import {
  type ByLine,
  type Cell,
  GRID_SIZE,
  isOnGrid,
  measureLines,
  sumKept,
  type SumStrikePuzzle,
  targetsOf,
} from "./puzzle";

export const LIVES = 3;

export type Move = { action: "strike" | "circle" | "uncircle"; cell: Cell } | { action: "restart" };

/**
 * A cell on the board: still open, struck out, circled by the player as a note, or kept by a mistake (a fixed circle
 * that can't be removed).
 */
export type CellState = "open" | "struck" | "circled" | "kept";

/**
 * The board in the current attempt (since the last restart), with running counts kept alongside the cells so every
 * move costs the same however full the board is: the mistakes so far (cells kept by a wrong strike) and the cells the
 * solution strikes that are still to strike.
 */
export type Board = Readonly<{
  cells: readonly (readonly CellState[])[];
  mistakes: number;
  strikesLeft: number;
}>;

/** A board replay can change as it plays moves; never handed out as one. */
interface BoardInPlay {
  cells: CellState[][];
  mistakes: number;
  strikesLeft: number;
}

export type MoveRefusal =
  /** The cell is already struck out. */
  | "cell_struck"
  /** The cell is circled, so it can't be struck or circled again until it's uncircled. */
  | "cell_circled"
  /** Only a circled cell can be uncircled. */
  | "not_circled"
  /** A cell kept by a mistake stays circled: it can't be struck, circled again or uncircled. */
  | "fixed_circle"
  /** Every life is lost: the only move left is to restart. */
  | "out_of_lives"
  /** A restart is only allowed once every life is lost. */
  | "lives_left"
  /** Nothing is added after a solve. */
  | "solved";

/** What a move did. */
export type MoveEffect = "struck" | "mistake" | "circled" | "uncircled" | "restarted";

export type MoveResult =
  | { accepted: true; board: Board; effect: MoveEffect }
  | { accepted: false; reason: MoveRefusal };

/** What a move did to the board in play, or why it isn't allowed. */
type MovePlayed = { accepted: true; effect: MoveEffect } | { accepted: false; reason: MoveRefusal };

function startBoard(puzzle: SumStrikePuzzle): BoardInPlay {
  return {
    cells: Array.from({ length: GRID_SIZE }, () => Array<CellState>(GRID_SIZE).fill("open")),
    mistakes: 0,
    strikesLeft: struckCellCount(puzzle),
  };
}

export function cellState(board: Board, [row, column]: Cell): CellState {
  return board.cells[row]![column]!;
}

/** Lives left after some mistakes in one attempt. */
export function livesLeftAfter(mistakes: number): number {
  return LIVES - mistakes;
}

export function livesLeft(board: Board): number {
  return livesLeftAfter(board.mistakes);
}

/** Every cell the solution strikes is struck. Struck cells are always right, so then every target is met. */
export function isSolved(board: Board): boolean {
  return board.strikesLeft === 0;
}

/** Applies one move to a copy of the board, or says why it isn't allowed. The board passed in is left as it was. */
export function applyMove(puzzle: SumStrikePuzzle, board: Board, move: Move): MoveResult {
  const next = copyToPlay(board);
  const played = playMove(puzzle, next, move);
  return played.accepted ? { accepted: true, board: next, effect: played.effect } : played;
}

/**
 * Replays moves on one board in play, keeping its counts up to date, so every move costs the same however full the
 * board is. Stops at the first move the rules refuse, saying which.
 */
export function replayMoves(
  puzzle: SumStrikePuzzle,
  moves: readonly Move[],
): { accepted: true; board: Board } | { accepted: false; reason: MoveRefusal; moveIndex: number } {
  const board = startBoard(puzzle);
  for (const [moveIndex, move] of moves.entries()) {
    const played = playMove(puzzle, board, move);
    if (!played.accepted) return { accepted: false, reason: played.reason, moveIndex };
  }
  return { accepted: true, board };
}

/** Clears the board in play for a fresh attempt, without making a new grid. */
function clearBoard(puzzle: SumStrikePuzzle, board: BoardInPlay) {
  for (const row of board.cells) row.fill("open");
  board.mistakes = 0;
  board.strikesLeft = struckCellCount(puzzle);
}

function struckCellCount(puzzle: SumStrikePuzzle): number {
  return puzzle.solution.reduce((count, row) => count + row.filter((keep) => !keep).length, 0);
}

function copyToPlay(board: Board): BoardInPlay {
  return { ...board, cells: board.cells.map((row) => [...row]) };
}

/** Plays one move on the board in play itself, or says why it isn't allowed (leaving the board as it was). */
function playMove(puzzle: SumStrikePuzzle, board: BoardInPlay, move: Move): MovePlayed {
  if (isSolved(board)) return { accepted: false, reason: "solved" };
  if (move.action === "restart") {
    if (livesLeft(board) > 0) return { accepted: false, reason: "lives_left" };
    clearBoard(puzzle, board);
    return { accepted: true, effect: "restarted" };
  }
  if (livesLeft(board) === 0) return { accepted: false, reason: "out_of_lives" };

  const [row, column] = move.cell;
  const state = board.cells[row]![column]!;
  const setCell = (next: CellState) => {
    board.cells[row]![column] = next;
  };
  switch (move.action) {
    case "strike": {
      const refusal = refusalToMark(state);
      if (refusal) return { accepted: false, reason: refusal };
      if (puzzle.solution[row]![column]) {
        setCell("kept");
        board.mistakes += 1;
        return { accepted: true, effect: "mistake" };
      }
      setCell("struck");
      board.strikesLeft -= 1;
      return { accepted: true, effect: "struck" };
    }
    case "circle": {
      const refusal = refusalToMark(state);
      if (refusal) return { accepted: false, reason: refusal };
      setCell("circled");
      return { accepted: true, effect: "circled" };
    }
    case "uncircle": {
      if (state === "kept") return { accepted: false, reason: "fixed_circle" };
      if (state !== "circled") return { accepted: false, reason: "not_circled" };
      setCell("open");
      return { accepted: true, effect: "uncircled" };
    }
  }
}

function refusalToMark(state: CellState): MoveRefusal | undefined {
  if (state === "struck") return "cell_struck";
  if (state === "circled") return "cell_circled";
  if (state === "kept") return "fixed_circle";
  return undefined;
}

/** A row or column's target, what its digits still left add up to, and whether they meet it. */
export interface LineSum {
  target: number;
  sum: number;
  complete: boolean;
}

/** Each row's and column's sum so far against its target. */
export function lineSums(puzzle: SumStrikePuzzle, board: Board): ByLine<LineSum> {
  const targets = targetsOf(puzzle);
  const notStruck = board.cells.map((row) => row.map((state) => state !== "struck"));
  const sums = measureLines(puzzle, notStruck, sumKept);
  return { rows: withTargets(sums.rows, targets.rows), columns: withTargets(sums.columns, targets.columns) };
}

function withTargets(sums: readonly number[], targets: readonly number[]): LineSum[] {
  return sums.map((sum, index) => ({ target: targets[index]!, sum, complete: sum === targets[index] }));
}

export function isMoveShaped(value: unknown): value is Move {
  if (typeof value !== "object" || value === null) return false;
  const { action, cell } = value as Record<string, unknown>;
  if (action === "restart") return cell === undefined;
  if (action !== "strike" && action !== "circle" && action !== "uncircle") return false;
  return Array.isArray(cell) && isOnGrid(cell);
}

/** Only the move's own fields, so nothing else a client sent is kept. */
export function normaliseMove(move: Move): Move {
  return move.action === "restart"
    ? { action: "restart" }
    : { action: move.action, cell: [move.cell[0], move.cell[1]] };
}

export function sameMove(first: Move, second: Move): boolean {
  if (first.action === "restart" || second.action === "restart") return first.action === second.action;
  return first.action === second.action && first.cell[0] === second.cell[0] && first.cell[1] === second.cell[1];
}
