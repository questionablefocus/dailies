import type { SudokuOutcome } from "./outcome";

/** What friends get of a solved Sudoku play: nothing past its being solved, not even the difficulty. */
export type SudokuFriendsOutcome = Record<string, never>;

export function outcomeForFriends(_outcome: SudokuOutcome): SudokuFriendsOutcome {
  return {};
}

/** A solved Sudoku play as friends see it: "Solved". There's no time and no lives, and no grid. */
export function summarizeOutcome(_outcome: SudokuFriendsOutcome): string {
  return "Solved";
}
