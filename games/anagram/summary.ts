import { pluralise } from "../counts";
import { findMilestone } from "./milestones";
import type { AnagramOutcome } from "./outcome";

/** A play's milestone and words, as both the share text and the summary put them: "Wordy · 23 words". */
export function milestoneAndWords(outcome: AnagramOutcome): string {
  return `${findMilestone(outcome.milestone).name} · ${pluralise(outcome.words, "word")}`;
}

/** A done Wordsmith play as friends see it: "Done · Wordy · 23 words". No words, no letters. */
export function summarizeOutcome(outcome: AnagramOutcome): string {
  return `Done · ${milestoneAndWords(outcome)}`;
}
