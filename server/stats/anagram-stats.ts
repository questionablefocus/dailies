import { MILESTONES, type MilestoneId } from "../../games/anagram/milestones";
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

/** A puzzle's tally counts each play under the best milestone it reached (`milestone:wordy`), once. */
type AnagramTallyKey = "score" | "words" | `milestone:${MilestoneId}`;

export const anagramStats: GameStats<"anagram", AnagramPlayerStats, AnagramPuzzleStats, AnagramTallyKey> = {
  playerStats(plays) {
    const outcomes = plays.map((play) => play.outcome);
    return {
      puzzlesDone: outcomes.filter(isDone).length,
      totalWordsFound: sum(outcomes.map((outcome) => outcome.words)),
      pangramsFound: sum(outcomes.map((outcome) => outcome.pangramsFound)),
      bestScore: outcomes.reduce((best, outcome) => Math.max(best, outcome.score), 0),
      puzzlesReachingMilestone: countReachingEachMilestone(outcomes),
    };
  },

  countPlay(outcome, count) {
    count("score", outcome.score);
    count("words", outcome.words);
    count(`milestone:${outcome.milestone}`, 1);
  },

  puzzleStats(tally) {
    const players = countIn(tally, "players");
    const reaching = reachingEachMilestone((milestone) => countIn(tally, `milestone:${milestone}`));
    return {
      averageScore: meanOf(countIn(tally, "score"), players),
      averageWords: meanOf(countIn(tally, "words"), players),
      shareReachingMilestone: Object.fromEntries(
        MILESTONES.map(({ id }) => [id, percentage(reaching[id], players)]),
      ) as Record<MilestoneId, number>,
    };
  },
};

function countReachingEachMilestone(outcomes: readonly AnagramOutcome[]): Record<MilestoneId, number> {
  const exact = new Map<MilestoneId, number>();
  for (const outcome of outcomes) {
    exact.set(outcome.milestone, (exact.get(outcome.milestone) ?? 0) + 1);
  }
  return reachingEachMilestone((milestone) => exact.get(milestone) ?? 0);
}

/**
 * For each milestone, how many plays got at least that far, given how many plays each milestone was the best one of
 * (a play's outcome holds the best milestone it reached).
 */
function reachingEachMilestone(bestOf: (milestone: MilestoneId) => number): Record<MilestoneId, number> {
  const cumulative = Array.from<number>({ length: MILESTONES.length });
  let atOrAbove = 0;
  for (let index = MILESTONES.length - 1; index >= 0; index -= 1) {
    atOrAbove += bestOf(MILESTONES[index]!.id);
    cumulative[index] = atOrAbove;
  }
  return Object.fromEntries(MILESTONES.map(({ id }, index) => [id, cumulative[index]!])) as Record<MilestoneId, number>;
}
