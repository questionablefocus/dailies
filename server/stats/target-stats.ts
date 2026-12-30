import { isOnPar } from "../../games/target/outcome";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { percentage } from "./numbers";

export interface TargetPlayerStats {
  solved: number;
  /** Whole percentage of puzzles played that were solved. */
  solveRate: number;
  /** Puzzles solved with par numbers. */
  onPar: number;
}

export interface TargetPuzzleStats {
  /** Whole percentage of plays that solved it. */
  solveRate: number;
  /** Whole percentage of solved plays that were on par. */
  shareOnPar: number;
}

type TargetPlay = PlaySummaryOf<"target">;

/**
 * Only a solve is saved now, so unsolved plays are those saved before banking was removed. Rates are of every play,
 * not of finished ones (which are all solved).
 */
export const targetStats: GameStats<"target", TargetPlayerStats, TargetPuzzleStats> = {
  playerStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solved: solved.length,
      solveRate: percentage(solved.length, plays.length),
      onPar: onParCount(solved),
    };
  },

  puzzleStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solveRate: percentage(solved.length, plays.length),
      shareOnPar: percentage(onParCount(solved), solved.length),
    };
  },
};

function solvedPlays(plays: readonly TargetPlay[]): TargetPlay[] {
  return plays.filter((play) => play.outcome.solved);
}

function onParCount(solved: readonly TargetPlay[]): number {
  return solved.filter((play) => isOnPar(play.outcome)).length;
}
