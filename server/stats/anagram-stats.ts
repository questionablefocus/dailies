import { hasReachedMilestone, MILESTONES, type MilestoneId } from "../../games/anagram/milestones";
import { type AnagramOutcome, countsForStreak, hasStarted } from "../../games/anagram/outcome";
import type { PlaySummary } from "../plays/plays";
import type { GameStats } from "./game-stats";
import { average, percentage, sum } from "./numbers";

export interface AnagramPlayerStats {
  totalWordsFound: number;
  pangramsFound: number;
  bestScore: number;
  /** For each milestone, how many of the player's puzzles got at least that far. */
  puzzlesReachingMilestone: Record<MilestoneId, number>;
}

export interface AnagramPuzzleStats {
  averageScore: number;
  averageWords: number;
  /** For each milestone, the whole percentage of players who got at least that far. */
  shareReachingMilestone: Record<MilestoneId, number>;
}

const outcomeOf = (play: PlaySummary) => play.outcome as AnagramOutcome;

export const anagramStats: GameStats<AnagramPlayerStats, AnagramPuzzleStats> = {
  hasStarted: (play) => hasStarted(outcomeOf(play)),
  isCompleted: (play) => countsForStreak(outcomeOf(play)),

  playerStats(plays) {
    const outcomes = plays.map(outcomeOf);
    return {
      totalWordsFound: sum(outcomes.map((outcome) => outcome.words)),
      pangramsFound: sum(outcomes.map((outcome) => outcome.pangramsFound)),
      bestScore: Math.max(0, ...outcomes.map((outcome) => outcome.score)),
      puzzlesReachingMilestone: countReachingEachMilestone(outcomes),
    };
  },

  puzzleStats(plays) {
    const outcomes = plays.map(outcomeOf);
    const reaching = countReachingEachMilestone(outcomes);
    return {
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
