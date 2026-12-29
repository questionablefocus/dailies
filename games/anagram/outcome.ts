import { hasReachedMilestone, MILESTONES, milestoneProgress, type MilestoneId } from "./milestones";
import type { AnagramProgress } from "./progress";
import type { AnagramPuzzle } from "./puzzle";
import { isPangram, totalScore } from "./scoring";

/** A summary of a play so far. Stored as JSON in `plays.outcome`. */
export interface AnagramOutcome {
  words: number;
  score: number;
  milestone: MilestoneId;
  pangramsFound: number;
}

const STREAK_MILESTONE: MilestoneId = "getting-going";

export function outcomeOf(puzzle: AnagramPuzzle, progress: AnagramProgress): AnagramOutcome {
  const score = totalScore(progress.foundWords);
  return {
    words: progress.foundWords.length,
    score,
    milestone: milestoneProgress(puzzle.maxScore, score).current.id,
    pangramsFound: progress.foundWords.filter(isPangram).length,
  };
}

/** A play counts toward the daily streak once it reaches "Getting going". */
export function countsTowardStreak(outcome: AnagramOutcome): boolean {
  return hasReachedMilestone(outcome.milestone, STREAK_MILESTONE);
}

/** A Wordsmith play is never finished: a player can come back to it at any time, even with every word found. */
export function isFinished(): boolean {
  return false;
}

/** An outcome stored with a play, if it has the shape of a Wordsmith outcome. */
export function parseOutcome(stored: unknown): AnagramOutcome | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const { words, score, milestone, pangramsFound } = stored as Record<string, unknown>;
  if (!isCount(words) || !isCount(score) || !isCount(pangramsFound)) return undefined;
  const reached = MILESTONES.find(({ id }) => id === milestone);
  if (!reached) return undefined;
  return { words, score, milestone: reached.id, pangramsFound };
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** A Wordsmith play is done once every word has been found; until then there is always more to find. */
export function foundEveryWord(outcome: AnagramOutcome): boolean {
  return outcome.milestone === "every-word";
}
