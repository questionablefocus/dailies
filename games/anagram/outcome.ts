import { hasReachedMilestone, milestoneProgress, type MilestoneId } from "./milestones";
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

/** A play has started once a word has been found; until then it's as if the puzzle hasn't been opened. */
export function hasStarted(outcome: AnagramOutcome): boolean {
  return outcome.words > 0;
}

/** Wordsmith never finishes; a play counts for the daily streak once it reaches "Getting going". */
export function countsForStreak(outcome: AnagramOutcome): boolean {
  return hasReachedMilestone(outcome.milestone, STREAK_MILESTONE);
}

/** A Wordsmith play is done once every word has been found; until then there is always more to find. */
export function foundEveryWord(outcome: AnagramOutcome): boolean {
  return outcome.milestone === "every-word";
}
