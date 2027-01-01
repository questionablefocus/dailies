import type { WriteOnPlayChange } from "../plays/plays";
import type { PuzzleStatsProjection } from "./puzzle-stats";
import type { StandingsProjection } from "./standings";

/**
 * What Stats writes in the batch that saves a play (Plays' `writeOnPlayChange` port), in the order the chain rule
 * needs: the puzzle's tally, then the player's standing. Each statement here runs only if the one before it changed a
 * row, and changes a row when it runs (`StatementsAfterPlayWrite`), so either may be missing without breaking the
 * chain.
 */
export function statsWritesOnPlayChange(
  puzzleStats: PuzzleStatsProjection,
  standings: StandingsProjection,
): WriteOnPlayChange {
  return (change) => [...puzzleStats.tallyStatementsFor(change), ...standings.standingsStatementsFor(change)];
}
