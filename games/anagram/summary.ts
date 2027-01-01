import { milestoneAndWords } from "./milestones";
import type { AnagramOutcome } from "./outcome";

/** What friends get of a done Wordsmith play: its milestone and how many words. No score, pangrams or bonus words. */
export type WordsmithFriendsOutcome = Pick<AnagramOutcome, "milestone" | "words">;

export function outcomeForFriends({ milestone, words }: AnagramOutcome): WordsmithFriendsOutcome {
  return { milestone, words };
}

/** A done Wordsmith play as friends see it: "Done · Wordy · 23 words". No words, no letters. */
export function summarizeOutcome(outcome: WordsmithFriendsOutcome): string {
  return `Done · ${milestoneAndWords(outcome)}`;
}
