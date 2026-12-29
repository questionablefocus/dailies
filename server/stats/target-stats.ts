import { isOnPar } from "../../games/target/outcome";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { average, percentage } from "./numbers";

export interface TargetPlayerStats {
  solved: number;
  /** Whole percentage of puzzles played that were solved. */
  solveRate: number;
  /** Tries per solved puzzle, to one decimal place. */
  averageTries: number;
  /** Puzzles solved with par numbers. */
  onPar: number;
}

export interface TargetPuzzleStats {
  /** Whole percentage of plays that solved it. */
  solveRate: number;
  /** Tries per solved play, to one decimal place. */
  averageTries: number;
  /** Whole percentage of solved plays that were on par. */
  shareOnPar: number;
  /** How close anyone got: 0 once someone solved it, null before anyone tried. */
  bestClosestAway: number | null;
}

type TargetPlay = PlaySummaryOf<"target">;

/** Only a solve finishes a Target play, so rates are of every play, not of finished ones (which are all solved). */
export const targetStats: GameStats<"target", TargetPlayerStats, TargetPuzzleStats> = {
  playerStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solved: solved.length,
      solveRate: percentage(solved.length, plays.length),
      averageTries: averageTriesOf(solved),
      onPar: onParCount(solved),
    };
  },

  puzzleStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solveRate: percentage(solved.length, plays.length),
      averageTries: averageTriesOf(solved),
      shareOnPar: percentage(onParCount(solved), solved.length),
      bestClosestAway: bestClosestAwayOf(plays),
    };
  },
};

function solvedPlays(plays: readonly TargetPlay[]): TargetPlay[] {
  return plays.filter((play) => play.outcome.solved);
}

function onParCount(solved: readonly TargetPlay[]): number {
  return solved.filter((play) => isOnPar(play.outcome)).length;
}

/** The smallest `closestAway` of any play that has tried, or null if none has. */
function bestClosestAwayOf(plays: readonly TargetPlay[]): number | null {
  return plays.reduce<number | null>((best, { outcome }) => {
    if (outcome.closestAway === null) return best;
    return best === null ? outcome.closestAway : Math.min(best, outcome.closestAway);
  }, null);
}

function averageTriesOf(solved: readonly TargetPlay[]): number {
  return average(solved.map((play) => play.outcome.tries));
}
