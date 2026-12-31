import { useId, useMemo, useState } from "react";

import { GameButton } from "~/components/GameButton";
import { pluralise } from "~/components/numbers";

/** The words found so far, alphabetically. Collapsed by default on small screens, always open on larger ones. */
export function FoundWordsList({ words }: { words: readonly string[] }) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const alphabetical = useMemo(() => words.toSorted((a, b) => a.localeCompare(b)), [words]);
  const heading = `You have found ${pluralise(words.length, "word")}`;

  return (
    <section aria-label="Found words" className="rounded-lg border border-stone-200 bg-white">
      <GameButton
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={() => setExpanded((isExpanded) => !isExpanded)}
        className="flex w-full items-center justify-between px-4 py-3 text-left font-medium sm:hidden"
      >
        {heading}
        <span aria-hidden="true" className="text-stone-500">
          {expanded ? "▲" : "▼"}
        </span>
      </GameButton>
      <h2 className="hidden px-4 py-3 font-medium sm:block">{heading}</h2>
      <ul
        id={listId}
        className={`${expanded ? "grid" : "hidden"} grid-cols-2 gap-x-4 gap-y-1 border-t border-stone-100 px-4 py-3 capitalize sm:grid sm:grid-cols-3`}
      >
        {alphabetical.map((word) => (
          <li key={word}>{word}</li>
        ))}
        {words.length === 0 && <li className="col-span-full text-stone-500 normal-case">No words yet.</li>}
      </ul>
    </section>
  );
}
