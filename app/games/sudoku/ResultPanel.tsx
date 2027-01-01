import type { Ref } from "react";

import { ResultCard } from "~/components/ResultCard";

import { sudokuUi } from "./ui";

/** A solved puzzle: a compact heading. */
export function ResultPanel({
  headingRef,
}: {
  /** The heading, which the game focuses on a solve so it is announced. */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <ResultCard
      theme={sudokuUi.theme}
      heading="Solved!"
      headingRef={headingRef}
      className="px-4 py-2"
      headingClassName="font-bold"
    />
  );
}
