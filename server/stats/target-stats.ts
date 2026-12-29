import { isOnPar } from "../../games/target/outcome";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { average, percentage } from "./numbers";

export interface TargetPlayerStats {
  /** Puzzles solved or revealed. */
  finished: number;
  solved: number;
  /** Whole percentage of finished puzzles that were solved. */
  solveRate: number;
  /** Tries per solved puzzle, to one decimal place. */
  averageTries: number;
  /** Puzzles solved with par numbers. */
  onPar: number;
  revealed: number;
}

export interface TargetPuzzleStats {
  /** Whole percentage of finished plays that were solved. */
  solveRate: number;
  /** Tries per solved play, to one decimal place. */
  averageTries: number;
  /** Whole percentage of finished plays solved with par numbers. */
  shareOnPar: number;
  /** Whole percentage of finished plays given up with a reveal. */
  shareRevealed: number;
  /** How close anyone got: 0 once someone solved it, null before anyone tried. */
  bestClosestAway: number | null;
}

type TargetPlay = PlaySummaryOf<"target">;

export const targetStats: GameStats<"target", TargetPlayerStats, TargetPuzzleStats> = {
  playerStats(plays) {
    const { finished, solved, revealed } = splitPlays(plays);
    return {
      finished: finished.length,
      solved: solved.length,
      solveRate: percentage(solved.length, finished.length),
      averageTries: averageTriesOf(solved),
      onPar: solved.filter((play) => isOnPar(play.outcome)).length,
      revealed: revealed.length,
    };
  },

  puzzleStats(plays) {
    const { finished, solved, revealed } = splitPlays(plays);
    return {
      solveRate: percentage(solved.length, finished.length),
      averageTries: averageTriesOf(solved),
      shareOnPar: percentage(solved.filter((play) => isOnPar(play.outcome)).length, finished.length),
      shareRevealed: percentage(revealed.length, finished.length),
      bestClosestAway: bestClosestAwayOf(plays),
    };
  },
};

function splitPlays(plays: readonly TargetPlay[]) {
  return {
    finished: plays.filter((play) => play.status === "finished"),
    solved: plays.filter((play) => play.outcome.solved),
    revealed: plays.filter((play) => play.outcome.revealed),
  };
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
