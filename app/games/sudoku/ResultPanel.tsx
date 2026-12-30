import type { Ref } from "react";

import type { SudokuOutcome } from "../../../games/sudoku/outcome";
import { difficultyName } from "../../../games/sudoku/share";

/** A solved puzzle, with its difficulty. */
export function ResultPanel({
  outcome,
  headingRef,
}: {
  outcome: SudokuOutcome;
  /** The heading, which the game focuses on a solve so it is announced. */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <section aria-label="Result" className="space-y-1 rounded-lg bg-sky-50 p-4 text-center text-sky-950">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold outline-none">
        Solved!
      </h2>
      <p>{`A ${difficultyName(outcome.difficulty).toLowerCase()} puzzle, done.`}</p>
    </section>
  );
}
