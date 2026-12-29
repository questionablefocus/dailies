import { type Cell, columnTargets, GRID_SIZE, isOnGrid, rowTargets, type SumStrikePuzzle } from "./puzzle";

export const LIVES = 3;

export type Move = { action: "strike" | "circle" | "uncircle"; cell: Cell } | { action: "restart" };

/**
 * A cell on the board: still open, struck out, circled by the player as a note, or kept by a mistake (a fixed circle
 * that can't be removed).
 */
export type CellState = "open" | "struck" | "circled" | "kept";

/** The board in the current attempt (since the last restart). */
export interface Board {
  cells: CellState[][];
  /** Wrong strikes in this attempt. */
  mistakes: number;
  restarts: number;
  solved: boolean;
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

export function startBoard(restarts = 0): Board {
  const cells = Array.from({ length: GRID_SIZE }, () => Array<CellState>(GRID_SIZE).fill("open"));
  return { cells, mistakes: 0, restarts, solved: false };
}

export function livesLeft(board: Board): number {
  return LIVES - board.mistakes;
}

/** Applies one move to the board, or says why it isn't allowed. */
export function applyMove(puzzle: SumStrikePuzzle, board: Board, move: Move): MoveResult {
  if (board.solved) return { accepted: false, reason: "solved" };
  if (move.action === "restart") {
    if (livesLeft(board) > 0) return { accepted: false, reason: "lives_left" };
    return { accepted: true, board: startBoard(board.restarts + 1), effect: "restarted" };
  }
  if (livesLeft(board) === 0) return { accepted: false, reason: "out_of_lives" };

  const [row, column] = move.cell;
  const state = board.cells[row]![column]!;
  const withCell = (next: CellState, changes: Partial<Board> = {}): Board => {
    const cells = board.cells.map((cellsInRow, rowIndex) =>
      rowIndex === row ? cellsInRow.map((cell, columnIndex) => (columnIndex === column ? next : cell)) : cellsInRow,
    );
    return { ...board, cells, ...changes };
  };

  switch (move.action) {
    case "strike": {
      const refusal = refusalToMark(state);
      if (refusal) return { accepted: false, reason: refusal };
      if (puzzle.solution[row]![column]) {
        return { accepted: true, board: withCell("kept", { mistakes: board.mistakes + 1 }), effect: "mistake" };
      }
      const struck = withCell("struck");
      return { accepted: true, board: { ...struck, solved: isSolved(puzzle, struck) }, effect: "struck" };
    }
    case "circle": {
      const refusal = refusalToMark(state);
      if (refusal) return { accepted: false, reason: refusal };
      return { accepted: true, board: withCell("circled"), effect: "circled" };
    }
    case "uncircle": {
      if (state === "kept") return { accepted: false, reason: "fixed_circle" };
      if (state !== "circled") return { accepted: false, reason: "not_circled" };
      return { accepted: true, board: withCell("open"), effect: "uncircled" };
    }
  }
}

function refusalToMark(state: CellState): MoveRefusal | undefined {
  if (state === "struck") return "cell_struck";
  if (state === "circled" || state === "kept") return "cell_circled";
  return undefined;
}

/** Every row and column meets its target; with one solution, that means every cell it strikes is struck. */
function isSolved(puzzle: SumStrikePuzzle, board: Board): boolean {
  return puzzle.solution.every((row, rowIndex) =>
    row.every((keep, column) => keep || board.cells[rowIndex]![column] === "struck"),
  );
}

/** A row or column's target, what its digits still left add up to, and whether they meet it. */
export interface LineSum {
  target: number;
  sum: number;
  complete: boolean;
}

/** Each row's sum so far against its target. */
export function rowSums(puzzle: SumStrikePuzzle, board: Board): LineSum[] {
  const targets = rowTargets(puzzle);
  return puzzle.grid.map((row, rowIndex) =>
    lineSum(
      targets[rowIndex]!,
      row.filter((_, column) => board.cells[rowIndex]![column] !== "struck"),
    ),
  );
}

/** Each column's sum so far against its target. */
export function columnSums(puzzle: SumStrikePuzzle, board: Board): LineSum[] {
  const targets = columnTargets(puzzle);
  return targets.map((target, column) =>
    lineSum(
      target,
      puzzle.grid.flatMap((row, rowIndex) => (board.cells[rowIndex]![column] === "struck" ? [] : [row[column]!])),
    ),
  );
}

function lineSum(target: number, digitsLeft: readonly number[]): LineSum {
  const sum = digitsLeft.reduce((total, digit) => total + digit, 0);
  return { target, sum, complete: sum === target };
}

export function isMoveShaped(value: unknown): value is Move {
  if (typeof value !== "object" || value === null) return false;
  const { action, cell } = value as Record<string, unknown>;
  if (action === "restart") return cell === undefined;
  if (action !== "strike" && action !== "circle" && action !== "uncircle") return false;
  return Array.isArray(cell) && cell.length === 2 && isOnGrid(cell as unknown as Cell);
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
