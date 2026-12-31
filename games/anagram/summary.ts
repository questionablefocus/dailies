import { milestoneAndWords } from "./milestones";
import type { AnagramOutcome } from "./outcome";

/** A done Wordsmith play as friends see it: "Done · Wordy · 23 words". No words, no letters. */
export function summarizeOutcome(outcome: AnagramOutcome): string {
  return `Done · ${milestoneAndWords(outcome)}`;
}
