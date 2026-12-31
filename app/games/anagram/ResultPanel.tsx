import { ResultCard } from "~/components/ResultCard";

import { findMilestone } from "../../../games/anagram/milestones";
import type { AnagramOutcome } from "../../../games/anagram/outcome";
import { GOAL_WORD_COUNT } from "../../../games/anagram/puzzle";
import { wordsmithUi } from "./ui";

/** Every goal word found: a compact note that the day is done and every other word still scores. */
export function ResultPanel({ outcome }: { outcome: AnagramOutcome }) {
  return (
    <ResultCard
      theme={wordsmithUi.theme}
      heading={`Done! All ${GOAL_WORD_COUNT} goal words found`}
      className="px-4 py-2"
      headingClassName="font-bold"
    >
      <p className="text-sm">
        You're at {findMilestone(outcome.milestone).name}. Keep going if you like: every word still scores.
      </p>
    </ResultCard>
  );
}
