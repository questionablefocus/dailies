import { type AnagramOutcome, isDone } from "../../../games/anagram/outcome";
import { GOAL_WORD_COUNT } from "../../../games/anagram/puzzle";
import type { WordCheck, WordRejection } from "../../../games/anagram/word-check";

export type SubmissionFeedback =
  | { kind: "accepted"; message: string }
  | { kind: "goal"; message: string }
  | { kind: "done"; message: string }
  | { kind: "pangram"; message: string }
  | { kind: "bonus"; message: string }
  | { kind: "rejected"; message: string };

const REJECTION_MESSAGES: Record<WordRejection, string> = {
  too_short: "Too short: words need at least 4 letters",
  letters_not_in_puzzle: "Uses a letter that isn't in the puzzle",
  not_in_word_list: "Not in the word list",
  already_found: "Already found",
};

/**
 * What to tell the player about a word they entered, given whether it's a goal word and the play's outcome with it: a
 * goal word says how many are found ("Goal word! +5 · 3 of 7"), and the last one that the day is done ("All 7 goal
 * words: done! +5"). A bonus word scores nothing, so it says only that it's a bonus.
 */
export function feedbackFor(check: WordCheck, isGoalWord: boolean, outcome: AnagramOutcome): SubmissionFeedback {
  if (!check.accepted) {
    return { kind: "rejected", message: REJECTION_MESSAGES[check.reason] };
  }
  if (check.kind === "bonus") {
    return { kind: "bonus", message: "Bonus word!" };
  }
  const points = `+${check.points}`;
  if (isGoalWord && isDone(outcome)) {
    return { kind: "done", message: `All ${GOAL_WORD_COUNT} goal words: done! ${points}` };
  }
  const goal = isGoalWord ? ` · ${outcome.goalWordsFound} of ${GOAL_WORD_COUNT}` : "";
  if (check.isPangram) {
    return { kind: "pangram", message: `Pangram! ${points}${goal}` };
  }
  if (isGoalWord) {
    return { kind: "goal", message: `Goal word! ${points}${goal}` };
  }
  return { kind: "accepted", message: `${praiseFor(check.points)} ${points}` };
}

function praiseFor(points: number): string {
  if (points >= 7) return "Brilliant!";
  if (points >= 5) return "Great!";
  return "Nice!";
}
