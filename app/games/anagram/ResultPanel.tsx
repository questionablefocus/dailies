import { ResultCard } from "~/components/ResultCard";

import { GOAL_WORD_COUNT } from "../../../games/anagram/puzzle";
import { wordsmithUi } from "./ui";

/** Every goal word found: a compact note that the day is done. The milestone track above shows the score. */
export function ResultPanel() {
  return (
    <ResultCard
      theme={wordsmithUi.theme}
      heading={`Done! All ${GOAL_WORD_COUNT} goal words found`}
      className="px-4 py-2"
      headingClassName="font-bold"
    />
  );
}
