import { useId, useMemo, useState } from "react";

import { GameButton } from "~/components/GameButton";

import { pluralise } from "../../../games/counts";

/** The words found so far, alphabetically. Collapsed by default on small screens, always open on larger ones. */
export function FoundWordsList({ words }: { words: readonly string[] }) {
  return (
    <CollapsibleWordList
      label="Found words"
      heading={`You have found ${pluralise(words.length, "word")}`}
      words={words}
      tone={{ section: "border-stone-200 bg-white", divider: "border-stone-100", muted: "text-stone-500" }}
    />
  );
}

/** The bonus words found so far, alphabetically, without points: they don't score. Hidden until the first one. */
export function BonusWordsList({ words }: { words: readonly string[] }) {
  if (words.length === 0) return null;
  return (
    <CollapsibleWordList
      label="Bonus words"
      heading={`${pluralise(words.length, "bonus word")}, which don't score`}
      words={words}
      tone={{ section: "border-sky-200 bg-sky-50 text-sky-950", divider: "border-sky-100", muted: "text-sky-700" }}
    />
  );
}

interface CollapsibleWordListProps {
  label: string;
  heading: string;
  words: readonly string[];
  /** Tailwind classes for the section, the line under the heading and the quieter text. */
  tone: { section: string; divider: string; muted: string };
}

function CollapsibleWordList({ label, heading, words, tone }: CollapsibleWordListProps) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const alphabetical = useMemo(() => words.toSorted((a, b) => a.localeCompare(b)), [words]);

  return (
    <section aria-label={label} className={`rounded-lg border ${tone.section}`}>
      <GameButton
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={() => setExpanded((isExpanded) => !isExpanded)}
        className="flex w-full items-center justify-between px-4 py-3 text-left font-medium sm:hidden"
      >
        {heading}
        <span aria-hidden="true" className={tone.muted}>
          {expanded ? "▲" : "▼"}
        </span>
      </GameButton>
      <h2 className="hidden px-4 py-3 font-medium sm:block">{heading}</h2>
      <ul
        id={listId}
        className={`${expanded ? "grid" : "hidden"} grid-cols-2 gap-x-4 gap-y-1 border-t ${tone.divider} px-4 py-3 capitalize sm:grid sm:grid-cols-3`}
      >
        {alphabetical.map((word) => (
          <li key={word}>{word}</li>
        ))}
        {words.length === 0 && <li className={`col-span-full normal-case ${tone.muted}`}>No words yet.</li>}
      </ul>
    </section>
  );
}
