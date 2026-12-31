import { isMistakeFree } from "../../games/number-cross/outcome";
import { type Size, SIZES } from "../../games/number-cross/puzzle";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { percentage } from "./numbers";
import { countIn } from "./puzzle-tally";

export interface NumberCrossPlayerStats {
  solved: number;
  /** Whole percentage of started puzzles that were solved: Number Cross only finishes when solved. */
  solveRate: number;
  /** The same, of the started puzzles of each size; null for a size not played yet. */
  solveRateBySize: Record<Size, number | null>;
  /** Puzzles solved without a single mistake, so with no restart either. */
  mistakeFreeSolves: number;
}

export interface NumberCrossPuzzleStats {
  /** Whole percentage of players who started the puzzle and solved it. */
  solveRate: number;
  /** Whole percentage of solves made without a single mistake, so with no restart either. */
  shareMistakeFree: number;
}

type NumberCrossPlay = PlaySummaryOf<"number-cross">;

/** Every stored play has started (a play is saved from the player's first move), so rates are of every play. */
export const numberCrossStats: GameStats<
  "number-cross",
  NumberCrossPlayerStats,
  NumberCrossPuzzleStats,
  "solved" | "mistakeFree"
> = {
  playerStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solved: solved.length,
      solveRate: percentage(solved.length, plays.length),
      solveRateBySize: Object.fromEntries(
        SIZES.map((size) => {
          const ofSize = plays.filter((play) => play.outcome.size === size);
          return [size, ofSize.length === 0 ? null : percentage(solvedPlays(ofSize).length, ofSize.length)];
        }),
      ) as Record<Size, number | null>,
      mistakeFreeSolves: solved.filter((play) => isMistakeFree(play.outcome)).length,
    };
  },

  countPlay(outcome, count) {
    if (!outcome.solved) return;
    count("solved", 1);
    if (isMistakeFree(outcome)) count("mistakeFree", 1);
  },

  puzzleStats(tally) {
    const solved = countIn(tally, "solved");
    return {
      solveRate: percentage(solved, countIn(tally, "players")),
      shareMistakeFree: percentage(countIn(tally, "mistakeFree"), solved),
    };
  },
};

function solvedPlays(plays: readonly NumberCrossPlay[]): NumberCrossPlay[] {
  return plays.filter((play) => play.outcome.solved);
}
