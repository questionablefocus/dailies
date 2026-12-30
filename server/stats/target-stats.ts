import { isOnPar } from "../../games/target/outcome";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { percentage } from "./numbers";
import { countIn } from "./puzzle-tally";

export interface TargetPlayerStats {
  solved: number;
  /** Whole percentage of started puzzles that were solved: Target only finishes when solved. */
  solveRate: number;
  /** Puzzles solved with par numbers. */
  onPar: number;
}

export interface TargetPuzzleStats {
  /** Whole percentage of players who started the puzzle and solved it. */
  solveRate: number;
  /** Whole percentage of solved plays that were on par. */
  shareOnPar: number;
}

type TargetPlay = PlaySummaryOf<"target">;

/** Every stored play has started (a play is saved from the player's first step), so rates are of every play. */
export const targetStats: GameStats<"target", TargetPlayerStats, TargetPuzzleStats, "solved" | "onPar"> = {
  playerStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solved: solved.length,
      solveRate: percentage(solved.length, plays.length),
      onPar: onParCount(solved),
    };
  },

  countPlay(outcome, count) {
    if (!outcome.solved) return;
    count("solved", 1);
    if (isOnPar(outcome)) count("onPar", 1);
  },

  puzzleStats(tally) {
    const solved = countIn(tally, "solved");
    return {
      solveRate: percentage(solved, countIn(tally, "players")),
      shareOnPar: percentage(countIn(tally, "onPar"), solved),
    };
  },
};

function solvedPlays(plays: readonly TargetPlay[]): TargetPlay[] {
  return plays.filter((play) => play.outcome.solved);
}

function onParCount(solved: readonly TargetPlay[]): number {
  return solved.filter((play) => isOnPar(play.outcome)).length;
}
