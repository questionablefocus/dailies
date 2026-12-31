import type { SudokuOutcome } from "./outcome";

/** A solved Sudoku play as friends see it: "Solved". There's no time and no lives, and no grid. */
export function summarizeOutcome(outcome: SudokuOutcome): string {
  return outcome.solved ? "Solved" : "Not solved";
}
