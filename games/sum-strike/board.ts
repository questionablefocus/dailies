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
export interface Board {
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
  /** A cell kept by a mistake stays circled. */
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

/** What a move did to the board it was played on, or why it isn't allowed. */
export type MoveOutcome = { accepted: true; effect: MoveEffect } | { accepted: false; reason: MoveRefusal };

export function startBoard(puzzle: SumStrikePuzzle): Board {
  return {
    cells: Array.from({ length: GRID_SIZE }, () => Array<CellState>(GRID_SIZE).fill("open")),
    mistakes: 0,
    strikesLeft: puzzle.solution.flat().filter((keep) => !keep).length,
  };
}

export function cellState(board: Board, [row, column]: Cell): CellState {
  return board.cells[row]![column]!;
}

/** Wrong strikes in this attempt: each one left a cell kept. */
export function mistakesOf(board: Board): number {
  return board.mistakes;
}

export function livesLeft(board: Board): number {
  return LIVES - board.mistakes;
}

/** Every cell the solution strikes is struck. Struck cells are always right, so then every target is met. */
export function isSolved(board: Board): boolean {
  return board.strikesLeft === 0;
}

/** Applies one move to a copy of the board, or says why it isn't allowed. The board passed in is left as it was. */
export function applyMove(puzzle: SumStrikePuzzle, board: Board, move: Move): MoveResult {
  const next = { ...board, cells: board.cells.map((row) => [...row]) };
  const outcome = applyMoveInPlace(puzzle, next, move);
  return outcome.accepted ? { accepted: true, board: next, effect: outcome.effect } : outcome;
}

/**
 * Applies one move to the board itself, keeping its counts up to date, or says why it isn't allowed (leaving the board
 * as it was). Replaying a log plays every move on one board this way.
 */
export function applyMoveInPlace(puzzle: SumStrikePuzzle, board: Board, move: Move): MoveOutcome {
  if (isSolved(board)) return { accepted: false, reason: "solved" };
  if (move.action === "restart") {
    if (livesLeft(board) > 0) return { accepted: false, reason: "lives_left" };
    Object.assign(board, startBoard(puzzle));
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
  if (state === "circled" || state === "kept") return "cell_circled";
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
