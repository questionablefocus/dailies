import { livesLeft } from "../lives";
import type { BoardMoves, MovePlayed } from "../move-log";
import {
  bankOf,
  blankIndexOf,
  type Cell,
  type Equation,
  isGridNumber,
  isOnLargestGrid,
  type NumberCrossPuzzle,
  numberAt,
} from "./puzzle";

export { LIVES, livesLeft } from "../lives";

export type Move = { action: "place"; cell: Cell; number: number } | { action: "restart" };

/**
 * The board in the current attempt (since the last restart). Blanks are listed in `puzzle.blanks` order. A placed
 * number is always the solution's, so a blank is either empty or holds its own number, and the bank's unused numbers
 * are exactly the empty blanks' numbers.
 */
export type Board = Readonly<{
  placed: readonly boolean[];
  /** The numbers found wrong for each blank in this attempt, which can't be tried there again. */
  ruledOut: readonly (readonly number[])[];
  mistakes: number;
  blanksLeft: number;
}>;

/** A board a replay can change as it plays moves; handed out only as a `Board`. */
interface BoardInPlay {
  placed: boolean[];
  ruledOut: number[][];
  mistakes: number;
  blanksLeft: number;
}

export type MoveRefusal =
  /** Only a blank takes a number: not a given, an operator, an empty square or a cell off the grid. */
  | "not_a_blank"
  /** The blank already holds its number. */
  | "cell_filled"
  /** The bank has no unused copy of that number (it was never in the bank, or every copy is placed). */
  | "not_in_bank"
  /** That number was already found wrong for that blank in this attempt, so it can't cost a second life. */
  | "ruled_out"
  /** Every life is lost: the only move left is to restart. */
  | "out_of_lives"
  /** A restart is only allowed once every life is lost. */
  | "lives_left"
  /** Nothing is added after a solve. */
  | "solved";

/** What a move did: placed the number, cost a life without placing it, or cleared the board. */
export type MoveEffect = "placed" | "mistake" | "restarted";

function startBoard(puzzle: NumberCrossPuzzle): BoardInPlay {
  return {
    placed: puzzle.blanks.map(() => false),
    ruledOut: puzzle.blanks.map(() => []),
    mistakes: 0,
    blanksLeft: puzzle.blanks.length,
  };
}

function copyToPlay(board: Board): BoardInPlay {
  return { ...board, placed: [...board.placed], ruledOut: board.ruledOut.map((numbers) => [...numbers]) };
}

/** Every blank holds its number, which is the one solution. */
export function isSolved(board: Board): boolean {
  return board.blanksLeft === 0;
}

/** True for a given number, and for a blank once its number is placed; false for every other square. */
export function isFilled(puzzle: NumberCrossPuzzle, board: Board, cell: Cell): boolean {
  if (typeof puzzle.grid[cell[0]]?.[cell[1]] !== "number") return false;
  const index = blankIndexOf(puzzle, cell);
  return index === undefined || board.placed[index]!;
}

/** True once every number in the equation is shown or placed. */
export function isEquationComplete(puzzle: NumberCrossPuzzle, board: Board, equation: Equation): boolean {
  return equation.numbers.every((cell) => isFilled(puzzle, board, cell));
}

/** True when the number was found wrong for that blank in this attempt. */
export function isRuledOut(puzzle: NumberCrossPuzzle, board: Board, cell: Cell, number: number): boolean {
  const index = blankIndexOf(puzzle, cell);
  return index !== undefined && board.ruledOut[index]!.includes(number);
}

/**
 * True when the number can be tried in the square: it's an empty blank, the bank has an unused copy of the number, and
 * the number isn't ruled out there. Trying it either places it or is a mistake; anything else is refused.
 */
export function canTry(puzzle: NumberCrossPuzzle, board: Board, cell: Cell, number: number): boolean {
  const index = blankIndexOf(puzzle, cell);
  return (
    index !== undefined &&
    !board.placed[index] &&
    unusedCopiesOf(puzzle, board, number) > 0 &&
    !board.ruledOut[index]!.includes(number)
  );
}

/** How many copies of a number the bank still has to place. */
export function unusedCopiesOf(puzzle: NumberCrossPuzzle, board: Board, number: number): number {
  return puzzle.blanks.filter((blank, index) => !board.placed[index] && numberAt(puzzle, blank) === number).length;
}

/** The bank's numbers, smallest first, each with whether that copy is placed (the first copies of a number are used first). */
export function bankWithUse(puzzle: NumberCrossPuzzle, board: Board): { number: number; used: boolean }[] {
  const placedLeft = new Map<number, number>();
  for (const [index, blank] of puzzle.blanks.entries()) {
    if (!board.placed[index]) continue;
    const number = numberAt(puzzle, blank);
    placedLeft.set(number, (placedLeft.get(number) ?? 0) + 1);
  }
  return bankOf(puzzle).map((number) => {
    const placed = placedLeft.get(number) ?? 0;
    placedLeft.set(number, placed - 1);
    return { number, used: placed > 0 };
  });
}

/** Plays one move on the board in play itself, or says why it isn't allowed (leaving the board as it was). */
function playMove(puzzle: NumberCrossPuzzle, board: BoardInPlay, move: Move): MovePlayed<MoveEffect, MoveRefusal> {
  if (isSolved(board)) return { accepted: false, reason: "solved" };
  if (move.action === "restart") {
    if (livesLeft(board.mistakes) > 0) return { accepted: false, reason: "lives_left" };
    Object.assign(board, startBoard(puzzle));
    return { accepted: true, effect: "restarted" };
  }
  if (livesLeft(board.mistakes) === 0) return { accepted: false, reason: "out_of_lives" };

  const index = blankIndexOf(puzzle, move.cell);
  if (index === undefined) return { accepted: false, reason: "not_a_blank" };
  if (board.placed[index]) return { accepted: false, reason: "cell_filled" };
  if (unusedCopiesOf(puzzle, board, move.number) === 0) return { accepted: false, reason: "not_in_bank" };
  if (board.ruledOut[index]!.includes(move.number)) return { accepted: false, reason: "ruled_out" };
  if (numberAt(puzzle, move.cell) !== move.number) {
    board.ruledOut[index]!.push(move.number);
    board.mistakes += 1;
    return { accepted: true, effect: "mistake" };
  }
  board.placed[index] = true;
  board.blanksLeft -= 1;
  return { accepted: true, effect: "placed" };
}

/** The move, with only its own fields so nothing else a client sent is kept, or undefined if it isn't one. */
function parseMove(value: unknown): Move | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { action, cell, number } = value as Record<string, unknown>;
  if (action === "restart") return cell === undefined && number === undefined ? { action } : undefined;
  if (action !== "place" || !Array.isArray(cell) || !isOnLargestGrid(cell) || !isGridNumber(number)) return undefined;
  return { action, cell: [cell[0], cell[1]], number };
}

function sameMove(first: Move, second: Move): boolean {
  if (first.action === "restart" || second.action === "restart") return first.action === second.action;
  return first.cell[0] === second.cell[0] && first.cell[1] === second.cell[1] && first.number === second.number;
}

/** How Number Cross's moves play out on its board, for its move log. */
export const numberCrossMoves: BoardMoves<NumberCrossPuzzle, Move, Board, BoardInPlay, MoveEffect, MoveRefusal> = {
  startBoard,
  copyToPlay,
  playMove,
  parseMove,
  sameMove,
};
