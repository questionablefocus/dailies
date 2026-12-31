import type { Ref } from "react";

import { ResultCard } from "~/components/ResultCard";

import type { SudokuOutcome } from "../../../games/sudoku/outcome";
import { difficultyName } from "../../../games/sudoku/share";
import { sudokuUi } from "./ui";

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
    <ResultCard theme={sudokuUi.theme} heading="Solved!" headingRef={headingRef} className="space-y-1 p-4">
      <p>{`A ${difficultyName(outcome.difficulty).toLowerCase()} puzzle, done.`}</p>
    </ResultCard>
  );
}
