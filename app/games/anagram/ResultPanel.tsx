import { findMilestone } from "../../../games/anagram/milestones";
import type { AnagramOutcome } from "../../../games/anagram/outcome";
import { GOAL_WORD_COUNT } from "../../../games/anagram/puzzle";

/** Every goal word found: a compact note that the day is done and every other word still scores. */
export function ResultPanel({ outcome }: { outcome: AnagramOutcome }) {
  return (
    <section aria-label="Result" className="rounded-lg bg-teal-50 px-4 py-2 text-center text-teal-950">
      <h2 className="font-bold">Done! All {GOAL_WORD_COUNT} goal words found</h2>
      <p className="text-sm">
        You're at {findMilestone(outcome.milestone).name}. Keep going if you like: every word still scores.
      </p>
    </section>
  );
}
