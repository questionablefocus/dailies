import { hasReachedMilestone, MILESTONES, type MilestoneId } from "../../games/anagram/milestones";
import { type AnagramOutcome, isDone } from "../../games/anagram/outcome";
import type { GameStats } from "./game-stats";
import { meanOf, percentage, sum } from "./numbers";
import { countIn } from "./puzzle-tally";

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
  averageScore: number;
  averageWords: number;
  /** For each milestone, the whole percentage of players who got at least that far. */
  shareReachingMilestone: Record<MilestoneId, number>;
}

export const anagramStats: GameStats<"anagram", AnagramPlayerStats, AnagramPuzzleStats> = {
  playerStats(plays) {
    const outcomes = plays.map((play) => play.outcome);
    return {
      puzzlesDone: outcomes.filter(isDone).length,
      totalWordsFound: sum(outcomes.map((outcome) => outcome.words)),
      pangramsFound: sum(outcomes.map((outcome) => outcome.pangramsFound)),
      bestScore: Math.max(0, ...outcomes.map((outcome) => outcome.score)),
      puzzlesReachingMilestone: countReachingEachMilestone(outcomes),
    };
  },

  puzzleTally(outcome) {
    const reached = MILESTONES.filter(({ id }) => hasReachedMilestone(outcome.milestone, id));
    return {
      score: outcome.score,
      words: outcome.words,
      ...Object.fromEntries(reached.map(({ id }) => [reachedKey(id), 1])),
    };
  },

  puzzleStats(tally) {
    const players = countIn(tally, "players");
    return {
      averageScore: meanOf(countIn(tally, "score"), players),
      averageWords: meanOf(countIn(tally, "words"), players),
      shareReachingMilestone: Object.fromEntries(
        MILESTONES.map(({ id }) => [id, percentage(countIn(tally, reachedKey(id)), players)]),
      ) as Record<MilestoneId, number>,
    };
  },
};

function reachedKey(milestone: MilestoneId): string {
  return `reached:${milestone}`;
}

/** For each milestone, how many plays got at least that far. A play's outcome holds the best milestone it reached. */
function countReachingEachMilestone(outcomes: readonly AnagramOutcome[]): Record<MilestoneId, number> {
  return Object.fromEntries(
    MILESTONES.map(({ id }) => [id, outcomes.filter((outcome) => hasReachedMilestone(outcome.milestone, id)).length]),
  ) as Record<MilestoneId, number>;
}
