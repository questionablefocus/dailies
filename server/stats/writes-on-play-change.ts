import type { WriteOnPlayChange } from "../plays/plays";
import type { PuzzleStatsProjection } from "./puzzle-stats";

/**
 * What Stats writes in the batch that saves a play (Plays' `writeOnPlayChange` port), in the order the chain rule
 * needs: the puzzle's tally. Each statement here runs only if the one before it changed a row, and changes a row when it
 * runs (`StatementsAfterPlayWrite`).
 */
export function statsWritesOnPlayChange(puzzleStats: PuzzleStatsProjection): WriteOnPlayChange {
  return (change) => [...puzzleStats.tallyStatementsFor(change)];
}
