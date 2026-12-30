import { isMistakeFree } from "../../games/sum-strike/outcome";
import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { average, meanOf, percentage } from "./numbers";
import { countIn } from "./puzzle-tally";

export interface SumStrikePlayerStats {
  solved: number;
  /** Whole percentage of started puzzles that were solved: Sum Strike only finishes when solved. */
  solveRate: number;
  /** Puzzles solved without a single mistake, so with no restart either. */
  mistakeFreeSolves: number;
  /** Restarts per started puzzle, to one decimal place. */
  averageRestarts: number;
}

export interface SumStrikePuzzleStats {
  /** Whole percentage of players who started the puzzle and solved it. */
  solveRate: number;
  /** Whole percentage of solves made without a single mistake, so with no restart either. */
  shareMistakeFree: number;
  /** Restarts per player, to one decimal place. */
  averageRestarts: number;
}

type SumStrikePlay = PlaySummaryOf<"sum-strike">;

export const sumStrikeStats: GameStats<"sum-strike", SumStrikePlayerStats, SumStrikePuzzleStats> = {
  playerStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solved: solved.length,
      solveRate: percentage(solved.length, plays.length),
      mistakeFreeSolves: solved.filter((play) => isMistakeFree(play.outcome)).length,
      averageRestarts: averageRestartsOf(plays),
    };
  },

  puzzleTally(outcome) {
    return {
      solved: outcome.solved ? 1 : 0,
      mistakeFree: outcome.solved && isMistakeFree(outcome) ? 1 : 0,
      restarts: outcome.restarts,
    };
  },

  puzzleStats(tally) {
    const players = countIn(tally, "players");
    const solved = countIn(tally, "solved");
    return {
      solveRate: percentage(solved, players),
      shareMistakeFree: percentage(countIn(tally, "mistakeFree"), solved),
      averageRestarts: meanOf(countIn(tally, "restarts"), players),
    };
  },
};

function solvedPlays(plays: readonly SumStrikePlay[]): SumStrikePlay[] {
  return plays.filter((play) => play.outcome.solved);
}

function averageRestartsOf(plays: readonly SumStrikePlay[]): number {
  return average(plays.map((play) => play.outcome.restarts));
}
