import type { PlaySummaryOf } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { average, percentage } from "./numbers";

export interface SumStrikePlayerStats {
  solved: number;
  /** Whole percentage of started puzzles that were solved: Strikeout only finishes when solved. */
  solveRate: number;
  /** Puzzles solved without a mistake in the solving attempt. */
  mistakeFreeSolves: number;
  /** Restarts per started puzzle, to one decimal place. */
  averageRestarts: number;
}

export interface SumStrikePuzzleStats {
  /** Whole percentage of players who started the puzzle and solved it. */
  solveRate: number;
  /** Whole percentage of solves made without a mistake in the solving attempt. */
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
      mistakeFreeSolves: solved.filter(isMistakeFree).length,
      averageRestarts: averageRestartsOf(plays),
    };
  },

  puzzleStats(plays) {
    const solved = solvedPlays(plays);
    return {
      solveRate: percentage(solved.length, plays.length),
      shareMistakeFree: percentage(solved.filter(isMistakeFree).length, solved.length),
      averageRestarts: averageRestartsOf(plays),
    };
  },
};

function solvedPlays(plays: readonly SumStrikePlay[]): SumStrikePlay[] {
  return plays.filter((play) => play.outcome.solved);
}

function isMistakeFree(play: SumStrikePlay): boolean {
  return play.outcome.mistakes === 0;
}

function averageRestartsOf(plays: readonly SumStrikePlay[]): number {
  return average(plays.map((play) => play.outcome.restarts));
}
