import { findGame } from "../catalog";
import { findMilestone, hasReachedMilestone, MILESTONES } from "./milestones";
import type { AnagramOutcome } from "./outcome";

const GAME_NAME = findGame("anagram")?.name ?? "Wordsmith";
const REACHED_SEGMENT = "🟨";
const UNREACHED_SEGMENT = "⬜";

/** For example: "Wordsmith #12 · Wordy · 23 words · 61 pts" followed by a milestone bar "🟨🟨🟨⬜⬜⬜". */
export function shareText(puzzleNumber: number, outcome: AnagramOutcome): string {
  const summary = [
    `${GAME_NAME} #${puzzleNumber}`,
    findMilestone(outcome.milestone).name,
    pluralise(outcome.words, "word", "words"),
    pluralise(outcome.score, "pt", "pts"),
  ].join(" · ");
  return `${summary}\n${milestoneBar(outcome)}`;
}

/** One segment per milestone after "Warming up", filled once reached. */
function milestoneBar(outcome: AnagramOutcome): string {
  return MILESTONES.slice(1)
    .map((milestone) => (hasReachedMilestone(outcome.milestone, milestone.id) ? REACHED_SEGMENT : UNREACHED_SEGMENT))
    .join("");
}

function pluralise(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
