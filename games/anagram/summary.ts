import { pluralise } from "../counts";
import { MILESTONES } from "./milestones";
import type { AnagramOutcome } from "./outcome";

/** A done Wordsmith play as friends see it: "Done · Wordy · 23 words". No words, no letters. */
export function summarizeOutcome(outcome: AnagramOutcome): string {
  const milestone = MILESTONES.find(({ id }) => id === outcome.milestone)?.name ?? outcome.milestone;
  return `Done · ${milestone} · ${pluralise(outcome.words, "word")}`;
}
