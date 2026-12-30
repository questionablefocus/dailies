import type { SubmitMoveRefusal } from "../../../games/move-log";
import type { MoveRefusal } from "../../../games/sudoku/board";

/** Why a move wasn't made, for the player. */
export function refusalMessage(reason: SubmitMoveRefusal<MoveRefusal>): string {
  switch (reason) {
    case "given":
      return "That digit is given: it can't be changed";
    case "same_digit":
      return "That cell already holds that digit";
    case "cell_empty":
      return "That cell is already empty";
    case "cell_filled":
      return "Notes go in empty cells: clear it first";
    case "nothing_to_undo":
      return "Nothing to undo";
    case "solved":
      return "Solved!";
    case "too_many_moves":
      return MOVE_LIMIT_MESSAGE;
  }
}

/** Shown once a play has made every move a log can hold. */
export const MOVE_LIMIT_MESSAGE = "This puzzle has reached the move limit and can't be finished today";

/** Said after a digit is placed, when it's worth saying: it clashes, or the grid is full but not solved. */
export function placedMessage(clashesWith: readonly string[], gridFullWithClashes: boolean): string | undefined {
  if (clashesWith.length > 0) return `That digit is already in its ${listOf(clashesWith)}`;
  if (gridFullWithClashes) return "The grid is full, but some digits clash";
  return undefined;
}

function listOf(items: readonly string[]): string {
  return items.length === 1 ? items[0]! : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}
