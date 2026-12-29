import type { WordCheck, WordRejection } from "../../../games/anagram/word-check";

export type SubmissionFeedback =
  | { kind: "accepted"; message: string }
  | { kind: "pangram"; message: string }
  | { kind: "rejected"; message: string };

const REJECTION_MESSAGES: Record<WordRejection, string> = {
  too_short: "Too short: words need at least 4 letters",
  letters_not_in_puzzle: "Uses a letter that isn't in the puzzle",
  not_in_word_list: "Not in the word list",
  already_found: "Already found",
};

export function feedbackFor(check: WordCheck): SubmissionFeedback {
  if (!check.accepted) {
    return { kind: "rejected", message: REJECTION_MESSAGES[check.reason] };
  }
  if (check.isPangram) {
    return { kind: "pangram", message: `Pangram! +${check.points}` };
  }
  return { kind: "accepted", message: `${praiseFor(check.points)} +${check.points}` };
}

function praiseFor(points: number): string {
  if (points >= 7) return "Brilliant!";
  if (points >= 5) return "Great!";
  return "Nice!";
}
