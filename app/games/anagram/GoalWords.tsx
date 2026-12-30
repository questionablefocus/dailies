import { GOAL_WORD_COUNT } from "../../../games/anagram/puzzle";

interface GoalWordsProps {
  goalWords: readonly string[];
  foundWords: readonly string[];
  goalWordsFound: number;
}

/**
 * The goal words as small letter boxes, shortest first: empty until found, then filled in. They wrap onto three or four
 * lines on a phone, and a long word wraps rather than overflowing.
 */
export function GoalWords({ goalWords, foundWords, goalWordsFound }: GoalWordsProps) {
  return (
    <section aria-label="Goal words" className="space-y-2">
      <h2 className="text-center text-sm font-medium text-stone-700">
        Goal words: {goalWordsFound} of {GOAL_WORD_COUNT}
      </h2>
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1.5">
        {goalWords.map((word) => (
          <GoalWord key={word} word={word} found={foundWords.includes(word)} />
        ))}
      </ul>
    </section>
  );
}

function GoalWord({ word, found }: { word: string; found: boolean }) {
  return (
    <li className="flex flex-wrap justify-center gap-px">
      <span className="sr-only">{found ? `${word}, found` : `${word.length} letters, not found yet`}</span>
      {[...word].map((letter, index) => (
        <span
          // oxlint-disable-next-line no-array-index-key -- a word's letters can repeat, so their place is their key
          key={index}
          aria-hidden="true"
          className={`flex size-5 items-center justify-center rounded-sm border text-xs font-bold uppercase ${
            found ? "border-teal-700 bg-teal-700 text-white" : "border-stone-500 bg-white"
          }`}
        >
          {found ? letter : ""}
        </span>
      ))}
    </li>
  );
}
