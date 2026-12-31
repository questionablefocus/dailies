import { gameBySlug } from "../catalog";
import { findMilestone, hasReachedMilestone, SCORING_MILESTONES } from "./milestones";
import { type AnagramOutcome, isDone } from "./outcome";
import { GOAL_WORD_COUNT } from "./puzzle";

const GAME_NAME = gameBySlug.anagram.name;
const REACHED_SEGMENT = "🟨";
const UNREACHED_SEGMENT = "⬜";

/**
 * For example: "Wordsmith #12 ✅ 7/7 · Wordy · 23 words" once done (every goal word found) or "Wordsmith #12 · 4/7 ·
 * Wordy · 23 words" before, with " · +3 bonus words" after once a bonus word is found, followed by a milestone bar
 * "🟨🟨🟨⬜⬜⬜".
 */
export function shareText(puzzleNumber: number, outcome: AnagramOutcome): string {
  const goal = `${outcome.goalWordsFound}/${GOAL_WORD_COUNT}`;
  const heading = isDone(outcome)
    ? `${GAME_NAME} #${puzzleNumber} ✅ ${goal}`
    : `${GAME_NAME} #${puzzleNumber} · ${goal}`;
  const bonus =
    outcome.bonusWordsFound > 0 ? [`+${pluralise(outcome.bonusWordsFound, "bonus word", "bonus words")}`] : [];
  const summary = [heading, findMilestone(outcome.milestone).name, pluralise(outcome.words, "word", "words"), ...bonus];
  return `${summary.join(" · ")}\n${milestoneBar(outcome)}`;
}

/** One segment per milestone after "Warming up", filled once reached. */
function milestoneBar(outcome: AnagramOutcome): string {
  return SCORING_MILESTONES.map((milestone) =>
    hasReachedMilestone(outcome.milestone, milestone.id) ? REACHED_SEGMENT : UNREACHED_SEGMENT,
  ).join("");
}

function pluralise(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
