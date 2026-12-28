import { practicePuzzle } from "~/games/anagram/practice-puzzle";
import { WordsmithGame } from "~/games/anagram/WordsmithGame";

import type { Route } from "./+types/anagram";

/** Practice numbers aren't daily puzzles, so shared results read "Wordsmith #0". */
const PRACTICE_PUZZLE_NUMBER = 0;

export function meta(): Route.MetaDescriptors {
  return [{ title: "Wordsmith: practice | Dailies" }];
}

export default function WordsmithPage() {
  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        <h1 className="text-2xl font-semibold">Wordsmith</h1>
        <span className="rounded-full bg-stone-200 px-3 py-0.5 text-sm font-medium text-stone-700">Practice</span>
      </div>
      <WordsmithGame puzzle={practicePuzzle} puzzleNumber={PRACTICE_PUZZLE_NUMBER} />
    </>
  );
}
