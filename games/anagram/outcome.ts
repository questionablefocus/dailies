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
 * goal progress on the play's next save.
 */
export function parseOutcome(stored: unknown): AnagramOutcome | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const { words, score, milestone, pangramsFound, goalWordsFound } = stored as Record<string, unknown>;
  if (!isCount(words) || !isCount(score) || !isCount(pangramsFound)) return undefined;
  const reached = MILESTONES.find(({ id }) => id === milestone);
  if (!reached) return undefined;
  const outcome = { words, score, milestone: reached.id, pangramsFound };
  if (goalWordsFound === undefined) return { ...outcome, goalWordsFound: goalWordsFoundBeforeGoalWords(reached.id) };
  if (!isCount(goalWordsFound) || goalWordsFound > GOAL_WORD_COUNT) return undefined;
  return { ...outcome, goalWordsFound };
}

/** All that an outcome from before goal words says about them: every goal word is found once every word is. */
function goalWordsFoundBeforeGoalWords(milestone: MilestoneId): number {
  return milestone === "every-word" ? GOAL_WORD_COUNT : 0;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}
