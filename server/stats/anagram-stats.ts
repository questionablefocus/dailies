import { hasReachedMilestone, MILESTONES, type MilestoneId } from "../../games/anagram/milestones";
import type { AnagramOutcome } from "../../games/anagram/outcome";
import type { GameStats } from "./game-stats";
import { average, percentage, sum } from "./numbers";

export interface AnagramPlayerStats {
  /** Puzzles with every goal word found. */
  puzzlesDone: number;
  totalWordsFound: number;
  pangramsFound: number;
  bestScore: number;
  /** For each milestone, how many of the player's puzzles got at least that far. */
  puzzlesReachingMilestone: Record<MilestoneId, number>;
}

export interface AnagramPuzzleStats {
  /** The whole percentage of players who found every goal word. */
  shareDone: number;
  averageScore: number;
  averageWords: number;
  /** For each milestone, the whole percentage of players who got at least that far. */
  shareReachingMilestone: Record<MilestoneId, number>;
}

export const anagramStats: GameStats<"anagram", AnagramPlayerStats, AnagramPuzzleStats> = {
  playerStats(plays) {
    const outcomes = plays.map((play) => play.outcome);
    return {
      puzzlesDone: outcomes.filter((outcome) => outcome.done).length,
      totalWordsFound: sum(outcomes.map((outcome) => outcome.words)),
      pangramsFound: sum(outcomes.map((outcome) => outcome.pangramsFound)),
      bestScore: Math.max(0, ...outcomes.map((outcome) => outcome.score)),
      puzzlesReachingMilestone: countReachingEachMilestone(outcomes),
    };
  },

  puzzleStats(plays) {
    const outcomes = plays.map((play) => play.outcome);
    const reaching = countReachingEachMilestone(outcomes);
    return {
      shareDone: percentage(outcomes.filter((outcome) => outcome.done).length, outcomes.length),
      averageScore: average(outcomes.map((outcome) => outcome.score)),
      averageWords: average(outcomes.map((outcome) => outcome.words)),
      shareReachingMilestone: Object.fromEntries(
        MILESTONES.map(({ id }) => [id, percentage(reaching[id], outcomes.length)]),
      ) as Record<MilestoneId, number>,
    };
  },
};

/** For each milestone, how many plays got at least that far. A play's outcome holds the best milestone it reached. */
function countReachingEachMilestone(outcomes: readonly AnagramOutcome[]): Record<MilestoneId, number> {
  return Object.fromEntries(
    MILESTONES.map(({ id }) => [id, outcomes.filter((outcome) => hasReachedMilestone(outcome.milestone, id)).length]),
  ) as Record<MilestoneId, number>;
}
