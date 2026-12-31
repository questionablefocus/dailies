import { isIntBetween, isRecord } from "../parse";
import { goalWordsOf } from "./goal-words";
import { MILESTONES, milestoneProgress, type MilestoneId } from "./milestones";
import type { AnagramProgress } from "./progress";
import { GOAL_WORD_COUNT, type AnagramPuzzle } from "./puzzle";
import { isPangram, totalScore } from "./scoring";

/** A summary of a play so far. Stored as JSON in `plays.outcome`. */
export interface AnagramOutcome {
  words: number;
  score: number;
  milestone: MilestoneId;
  pangramsFound: number;
  /** How many of the puzzle's goal words have been found, out of `GOAL_WORD_COUNT`; all of them is done (`isDone`). */
  goalWordsFound: number;
  /** How many bonus words have been found. They count for nothing else: not `words`, the score or the goal words. */
  bonusWordsFound: number;
}

export function outcomeOf(puzzle: AnagramPuzzle, progress: AnagramProgress): AnagramOutcome {
  const score = totalScore(progress.foundWords);
  const goalWordsFound = goalWordsOf(puzzle).filter((word) => progress.foundWords.includes(word)).length;
  return {
    words: progress.foundWords.length,
    score,
    milestone: milestoneProgress(puzzle.maxScore, score).current.id,
    pangramsFound: progress.foundWords.filter(isPangram).length,
    goalWordsFound,
    bonusWordsFound: progress.bonusWords.length,
  };
}

/** True once every goal word has been found, which finishes the day. Play can carry on after. */
export function isDone(outcome: Pick<AnagramOutcome, "goalWordsFound">): boolean {
  return outcome.goalWordsFound === GOAL_WORD_COUNT;
}

/** A play counts toward the daily streak once it's done: every goal word found. */
export function countsTowardStreak(outcome: AnagramOutcome): boolean {
  return isDone(outcome);
}

/** A play is finished once it's done, though the player can keep finding words after. */
export function isFinished(outcome: AnagramOutcome): boolean {
  return isDone(outcome);
}

/**
 * An outcome stored with a play, if it has the shape of a Wordsmith outcome. Outcomes saved before goal words (2026-12-30)
 * have no goal progress: they read as done only with every word found (which includes every goal word), and get their
 * goal progress on the play's next save. Outcomes saved before bonus words (2026-12-31) found none.
 */
export function parseOutcome(stored: unknown): AnagramOutcome | undefined {
  if (!isRecord(stored)) return undefined;
  const { words, score, milestone, pangramsFound, goalWordsFound, bonusWordsFound = 0 } = stored;
  if (!isIntBetween(words, 0) || !isIntBetween(score, 0) || !isIntBetween(pangramsFound, 0)) return undefined;
  if (pangramsFound > words || (words === 0) !== (score === 0)) return undefined;
  const reached = MILESTONES.find(({ id }) => id === milestone);
  if (!reached) return undefined;
  const resolvedGoalWords = goalWordsFound === undefined ? goalWordsFoundBeforeGoalWords(reached.id) : goalWordsFound;
  if (!isIntBetween(resolvedGoalWords, 0, GOAL_WORD_COUNT) || resolvedGoalWords > words) return undefined;
  if (!isIntBetween(bonusWordsFound, 0)) return undefined;
  return { words, score, milestone: reached.id, pangramsFound, goalWordsFound: resolvedGoalWords, bonusWordsFound };
}

/** All that an outcome from before goal words says about them: every goal word is found once every word is. */
function goalWordsFoundBeforeGoalWords(milestone: MilestoneId): number {
  return milestone === "every-word" ? GOAL_WORD_COUNT : 0;
}
