import { gameBySlug } from "../catalog";
import { withPuzzleLink } from "../share-link";
import { findMilestone, hasReachedMilestone, MILESTONES } from "./milestones";
import { type AnagramOutcome, isDone } from "./outcome";
import { GOAL_WORD_COUNT } from "./puzzle";

const GAME_NAME = gameBySlug.anagram.name;
const REACHED_SEGMENT = "🟨";
const UNREACHED_SEGMENT = "⬜";

/**
 * For example: "Wordsmith #12 ✅ 7/7 · Wordy · 23 words" once done (every goal word found) or "Wordsmith #12 · 4/7 ·
 * Wordy · 23 words" before, followed by a milestone bar "🟨🟨🟨⬜⬜⬜" and the puzzle's link.
 */
export function shareText(puzzleNumber: number, outcome: AnagramOutcome, puzzleUrl: string): string {
  const goal = `${outcome.goalWordsFound}/${GOAL_WORD_COUNT}`;
  const heading = isDone(outcome)
    ? `${GAME_NAME} #${puzzleNumber} ✅ ${goal}`
    : `${GAME_NAME} #${puzzleNumber} · ${goal}`;
  const summary = [heading, findMilestone(outcome.milestone).name, pluralise(outcome.words, "word", "words")].join(
    " · ",
  );
  return withPuzzleLink(`${summary}\n${milestoneBar(outcome)}`, puzzleUrl);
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
